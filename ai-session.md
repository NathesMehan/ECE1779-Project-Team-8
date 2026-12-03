## Session 1: Gemini API Model Selection

### Prompt

The current Gemini model (`gemini-3.8-flash`) repeatedly returns HTTP 503 errors. How can we resolve this issue?

### AI Response

AI suggested testing `gemini-3.8-flash` in Google AI Studio to determine whether the issue originated from Gemini or the local development environment. If the model worked normally in Google AI Studio, AI recommended further testing the local environment.

### What Your Team Did With It

- Tested `gemini-3.8-flash` in Google AI Studio, where it responded quickly. However, HTTP 503 errors persisted within the project. Further testing revealed no apparent issues with the local development environment.
- Independently evaluated alternative models, including `gemini-3.7-flash` and `gemini-3.5-flash`. Both passed testing in Google AI Studio, but `gemini-3.7-flash` showed slow response times and occasional HTTP 503 errors when integrated into the project.
- Ultimately selected `gemini-3.5-flash` because it demonstrated faster response times and greater stability within the project.

## Session 2: Implementing Streaming Responses

### Prompt

The Gemini API takes approximately one minute to return a response. How can we make it response faster?

### AI Response

AI suggested using Gemini's streaming API to receive text chunks incrementally instead of waiting for the entire response to be generated.

### What Your Team Did With It

- Modified the LLM service to process incoming text chunks and accumulate the complete response.
- Adapted the streaming implementation to the existing background worker and PostgreSQL storage workflow.
- Verified successful streaming generation and complete response storage. Recognized that real-time frontend display required additional integration with the backend.