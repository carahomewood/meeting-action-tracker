// ========================================================
// 7. STRUCTURED OUTPUT SCHEMA AND GROQ API
// ========================================================

function getExtractionSchema() {
  const string = { type: 'string' };
  const number = { type: 'number' };

  function arraySchema(fields) {
    const properties = {
      ...fields,
      source_text: string,
      confidence: number
    };

    return {
      type: 'array',
      items: {
        type: 'object',
        properties: properties,
        required: Object.keys(properties),
        additionalProperties: false
      }
    };
  }

  return {
    type: 'object',

    properties: {
      actions: arraySchema({
        task: string,
        owner: string,
        due_date: string
      }),

      followups: arraySchema({
        description: string
      }),

      notes: arraySchema({
        category: {
          type: 'string',
          enum: NOTE_CATEGORIES
        },
        description: string
      })
    },

    required: ['actions', 'followups', 'notes'],
    additionalProperties: false
  };
}


function extractTasksWithGroq(meetingText, members, meetingDate) {
  const apiKey = PropertiesService
    .getScriptProperties()
    .getProperty('GROQ_API_KEY');

  if (!apiKey) throw new Error('Missing GROQ_API_KEY.');

  const payload = {
    model: CONFIG.MODEL,

    messages: [
      {
        role: 'system',
        content: getExtractionPrompt(meetingDate, members)
      },
      {
        role: 'user',
        content: 'Analyse these meeting minutes:\n\n' + meetingText
      }
    ],

    reasoning_effort: 'low',
    max_completion_tokens: 5000,

    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'meeting_analysis',
        strict: true,
        schema: getExtractionSchema()
      }
    }
  };

  const response = UrlFetchApp.fetch(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + apiKey },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    }
  );

  const status = response.getResponseCode();

  if (status === 429) {
    throw new Error('Groq rate limit reached. Try again later.');
  }

  if (status < 200 || status >= 300) {
    throw new Error('Groq API error: HTTP ' + status);
  }

  const result = JSON.parse(response.getContentText());
  const content = result.choices?.[0]?.message?.content;

  if (!content) throw new Error('Groq returned no content.');

  const extracted = JSON.parse(content);

  for (const key of ['actions', 'followups', 'notes']) {
    if (!Array.isArray(extracted[key])) {
      throw new Error('Missing extraction array: ' + key);
    }
  }

  return extracted;
}
