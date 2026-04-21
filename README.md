# 🚀 SaaS HR Platform

Complete HR management platform with workflows, AI, and document generation.

## Quick Start

```bash
# Install backend
cd backend && npm install && cd ..

# Install frontend  
cd frontend && npm install && cd ..

# Start with Docker
docker-compose -f docker/docker-compose.yml up

# Or development mode (needs DB running)
npm run dev
```

## Features

- ✅ Multi-tenant authentication
- ✅ Candidate management
- ✅ Intelligent workflows
- ✅ Evaluations & scoring
- ✅ AI-powered recommendations
- ✅ Document generation
- ✅ Real-time dashboard
- ✅ Event-driven architecture

## Tech Stack

- Backend: Node.js + Express + TypeScript
- Frontend: React + Vite + TypeScript
- Database: PostgreSQL
- Cache: Redis
- Jobs: Bull
- IA: OpenAI
- Container: Docker

## Access

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000
- Health Check: http://localhost:3000/health
