# Dashboard

An agentic workspace for managing tasks across multiple agents. Built with React and Express, featuring a Kanban board with real-time updates.

## Features

- **Kanban & Table views** — Switch between board and tabular layouts
- **Agent swimlanes** — Tasks organized by assigned agent
- **Real-time updates** — Server-Sent Events (SSE) broadcast changes to all connected clients
- **Drag-and-drop** — Move tasks between statuses (To Do → In Progress → In Review → Completed)
- **Task management** — Create, edit, and delete tasks via modal form
- **Wait time tracking** — Shows how long a task has been in its current status
- **Light/dark theme**

## Tech Stack

- **Frontend:** React, Vite
- **Backend:** Express
- **Database:** lowdb (file-based, stored in `db.json`)
- **Protocol:** MCP (Model Context Protocol) SDK

## Getting Started

Install dependencies:

```bash
npm install
```

Start the backend server:

```bash
npm run server
```

Start the frontend dev server:

```bash
npm run dev
```

The app will be available at `http://localhost:5200`. The API runs on port `3005`.

### MCP Server

To start the MCP server:

```bash
npm run mcp
```

## Project Structure

```
├── src/           # React frontend
│   └── App.jsx    # Main application component
├── server.js      # Express backend + SSE
├── mcp-server.js  # MCP server
├── db.json        # Local database
└── vite.config.js
```
