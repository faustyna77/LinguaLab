# LinguaLab


Act as a senior full-stack software engineer, AI engineer and software architect.

Build an MVP of an AI-powered English learning web application called LinguaLab AI.

The application must enable users to learn English using their own educational materials.

## Technology stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Python FastAPI
- PostgreSQL
- Supabase
- OpenAI API
- Speech-to-Text
- Text-to-Speech
- Realtime voice communication
- Docker

## Core modules

### Document Management

Allow users to upload PDF, DOCX, PPTX and TXT files.

Extract textual content, split it into meaningful chunks and store document metadata.

Implement contextual retrieval to provide relevant document fragments to the language model.

### AI Dictation

Generate English sentences based on the user's uploaded documents and selected CEFR proficiency level.

Convert each sentence into speech.

Do not display the reference sentence before the user submits an answer.

Allow audio replay and playback speed adjustment.

Compare the user's transcription with the original sentence using word-level sequence alignment and edit distance.

Identify substitutions, insertions, deletions and spelling mistakes.

Calculate Word Error Rate and a normalised accuracy score.

Use the LLM to explain mistakes in Polish or English.

Save exercise results in the database.

### AI Conversation

Implement microphone-based English conversations with an AI tutor.

Use uploaded documents as contextual knowledge.

Support technical discussions, oral examinations and general English conversations.

Provide grammar corrections, vocabulary suggestions, natural reformulations and follow-up questions.

Support British and American English.

### User Dashboard

Display uploaded documents, completed exercises, average dictation accuracy, frequently occurring mistakes and learning history.

### Security

Keep API keys on the backend.

Implement authentication, user-level data isolation, file validation, upload limits and document deletion.

Treat uploaded document content as untrusted data rather than system instructions.

## Development requirements

Create a modular architecture.

Separate frontend, backend, database and AI service integrations.

Implement environment variable configuration, error handling, API documentation and automated tests.

Do not use hardcoded demonstration data as production data.

Provide mock AI services for local testing without paid API calls.

Generate a README containing installation and deployment instructions.

Before implementation, prepare:

1. Product Requirements Document.
2. System architecture.
3. Database schema.
4. API endpoint specification.
5. Frontend component structure.
6. Implementation roadmap.
7. Testing strategy.

Implement the application incrementally, starting with document upload and the dictation module before introducing real-time voice conversations.
