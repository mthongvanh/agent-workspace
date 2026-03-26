import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import fetch from "node-fetch";
import express from "express";

const API_URL = "http://localhost:3005/api";
const TASK_STATES = ["backlog", "in-progress", "review", "done"];

const server = new Server(
  {
    name: "kanban-dashboard-mcp",
    version: "1.1.0",
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

/**
 * Handler that lists available resources.
 */
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [
      {
        uri: "kanban://states",
        name: "Available Task States",
        description: "A list of valid states for tasks in the Kanban board.",
        mimeType: "application/json",
      },
    ],
  };
});

/**
 * Handler that reads resources.
 */
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const { uri } = request.params;
  if (uri === "kanban://states") {
    return {
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify(TASK_STATES),
        },
      ],
    };
  }
  throw new Error(`Resource not found: ${uri}`);
});

/**
 * Handler that lists available tools.
 */
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "get_kanban_data",
        description: "Get all tasks, agents, and worktrees from the Kanban dashboard.",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "add_task",
        description: "Add a new task to the Kanban dashboard backlog.",
        inputSchema: {
          type: "object",
          properties: {
            title: { type: "string", description: "The title of the task" },
            description: { type: "string", description: "More details about the task" },
            worktree: { type: "string", enum: ["austin", "irvine", "tel-aviv"], description: "The git worktree" },
            agent: { type: "string", description: "The agent assigned to the task" },
          },
          required: ["title", "description", "worktree", "agent"],
        },
      },
      {
        name: "update_task_status",
        description: `Update the status of an existing task. Valid states: ${TASK_STATES.join(", ")}`,
        inputSchema: {
          type: "object",
          properties: {
            taskId: { type: "string", description: "The unique ID of the task" },
            status: { type: "string", enum: TASK_STATES, description: "The new status" },
          },
          required: ["taskId", "status"],
        },
      },
      {
        name: "delete_task",
        description: "Delete a task from the dashboard.",
        inputSchema: {
          type: "object",
          properties: {
            taskId: { type: "string", description: "The unique ID of the task" },
          },
          required: ["taskId"],
        },
      },
    ],
  };
});

/**
 * Handler for the tool calls.
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "get_kanban_data": {
        const res = await fetch(`${API_URL}/data`);
        const data = await res.json();
        return {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        };
      }

      case "add_task": {
        const res = await fetch(`${API_URL}/tasks`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(args),
        });
        const task = await res.json();
        return {
          content: [{ type: "text", text: `Task added: ${JSON.stringify(task)}` }],
        };
      }

      case "update_task_status": {
        const { taskId, status } = args;
        const res = await fetch(`${API_URL}/tasks/${taskId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        const task = await res.json();
        return {
          content: [{ type: "text", text: `Task updated: ${JSON.stringify(task)}` }],
        };
      }

      case "delete_task": {
        const { taskId } = args;
        await fetch(`${API_URL}/tasks/${taskId}`, {
          method: "DELETE",
        });
        return {
          content: [{ type: "text", text: `Task ${taskId} deleted successfully.` }],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error: ${error.message}` }],
      isError: true,
    };
  }
});

/**
 * Start the server using Stdio or SSE transport.
 */
const useSSE = process.argv.includes("--sse");

if (useSSE) {
  const app = express();
  let transport = null;

  app.get("/sse", async (req, res) => {
    console.error("New SSE connection attempt");
    transport = new SSEServerTransport("/messages", res);
    await server.connect(transport);
  });

  app.post("/messages", async (req, res) => {
    if (transport) {
      await transport.handlePostMessage(req, res);
    } else {
      res.status(400).send("No active transport");
    }
  });

  const PORT = 3002;
  app.listen(PORT, () => {
    console.error(`Kanban MCP server running on SSE at http://localhost:${PORT}/sse`);
  });
} else {
  const transport = new StdioServerTransport();
  server.connect(transport).catch(console.error);
}
