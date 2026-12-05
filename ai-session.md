# AI Interaction Record — LLM Context Workspace

## Session 1: Gemini API Model Selection

### Prompt

The current Gemini model (`gemini-3.8-flash`) repeatedly returns HTTP 503 errors. How can we resolve this issue?

### AI Response

AI suggested testing `gemini-3.8-flash` in Google AI Studio to determine whether the issue originated from Gemini or the local development environment. If the model worked normally in Google AI Studio, AI recommended further testing the local environment.

### What Our Team Did With It

- Tested `gemini-3.8-flash` in Google AI Studio, where it responded quickly. However, HTTP 503 errors persisted within the project. Further testing revealed no apparent issues with the local development environment.
- Independently evaluated alternative models, including `gemini-3.7-flash` and `gemini-3.5-flash`. Both passed testing in Google AI Studio, but `gemini-3.7-flash` showed slow response times and occasional HTTP 503 errors when integrated into the project.
- Ultimately selected `gemini-3.5-flash` because it demonstrated faster response times and greater stability within the project.

## Session 2: Implementing Streaming Responses

### Prompt

The Gemini API takes approximately one minute to return a response. How can we make it respond faster?

### AI Response

AI suggested using Gemini's streaming API to receive text chunks incrementally instead of waiting for the entire response to be generated.

### What Our Team Did With It

- Modified the LLM service to process incoming text chunks and accumulate the complete response.
- Adapted the streaming implementation to the existing background worker and PostgreSQL storage workflow.
- Verified successful streaming generation and complete response storage. Recognized that real-time frontend display required additional integration with the backend.

## Session 3: Fixing a TypeScript Build Error in the REST API Client

### Prompt

Help implement a centralized REST API client in TypeScript that handles backend requests and HTTP errors for the React frontend.

### AI Response

AI proposed an `ApiError` class using a TypeScript constructor parameter property (`public status: number`). The generated approach was incompatible with the project's TypeScript configuration, which enabled `erasableSyntaxOnly`.

### What Our Team Did With It

- Ran the frontend production build (`npm run build`) and encountered TypeScript error `TS1294`.
- Replaced the parameter property with an explicitly declared `status` field, initialized inside the `ApiError` constructor.
- Re-ran `npm run build` successfully, verifying that the corrected REST API client compiled without errors.

## Session 4: Verifying WebSocket Updates on DigitalOcean

### Prompt

How do I verify that the updated deployment is using WebSockets on the live site?

### AI Response

AI suggested opening the Documents page on the public HTTPS site, using Chrome DevTools to inspect the `workspace-updates` connection, and uploading a small test file while watching the socket's Messages tab. A `refresh` message tells the frontend to fetch updated data, so the document status is checked on the page.

### What Our Team Did With It

- Signed in to the public deployment and opened the Documents page with DevTools recording network traffic.
- Uploaded a small text file and observed incoming `refresh` messages on the `workspace-updates` connection.
- Confirmed that the file reached **Completed** in the document list without manually reloading the page.
