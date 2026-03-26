import { spawn } from "child_process";

const mcpServer = spawn("node", ["mcp-server.js"], {
  cwd: process.cwd(),
});

let output = "";
mcpServer.stdout.on("data", (data) => {
  output += data.toString();
  console.log("MCP Output:", data.toString());
});

mcpServer.stderr.on("data", (data) => {
  console.error("MCP Log:", data.toString());
});

// Utility to send JSON-RPC to the server
const send = (msg) => {
  const json = JSON.stringify(msg) + "\n";
  mcpServer.stdin.write(json);
};

// 1. Send initialize
setTimeout(() => {
  console.log("Sending initialize...");
  send({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "test-client", version: "1.0.0" }
    }
  });
}, 1000);

// 2. List tools
setTimeout(() => {
  console.log("Sending list_tools...");
  send({
    jsonrpc: "2.0",
    id: 2,
    method: "tools/list",
    params: {}
  });
}, 2000);

// 2.5 List resources
setTimeout(() => {
  console.log("Sending list_resources...");
  send({
    jsonrpc: "2.0",
    id: 4,
    method: "resources/list",
    params: {}
  });
}, 2500);

// 2.6 Read resource: kanban://states
setTimeout(() => {
  console.log("Sending read_resource: kanban://states...");
  send({
    jsonrpc: "2.0",
    id: 5,
    method: "resources/read",
    params: { uri: "kanban://states" }
  });
}, 2800);

// 3. Call get_kanban_data
setTimeout(() => {
  console.log("Sending call_tool: get_kanban_data...");
  send({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "get_kanban_data",
      arguments: {}
    }
  });
}, 3000);

// Exit after tests
setTimeout(() => {
  console.log("Test finished.");
  mcpServer.kill();
  process.exit(0);
}, 5000);
