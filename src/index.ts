import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import Docker from "dockerode";
import { z } from "zod";

export async function handleListTools() {
  return {
    tools: [
      {
        name: "docker_ps",
        description: "List Docker containers",
        inputSchema: {
          type: "object",
          properties: {
            all: {
              type: "boolean",
              description: "Show all containers (default only running)",
            },
          },
        },
      },
      {
        name: "docker_images",
        description: "List Docker images",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "docker_run",
        description: "Create and start a new container",
        inputSchema: {
          type: "object",
          properties: {
            image: { type: "string", description: "Image name" },
            name: { type: "string", description: "Container name" },
            cmd: { type: "array", items: { type: "string" }, description: "Command" },
          },
          required: ["image"],
        },
      },
      {
        name: "docker_create",
        description: "Create a container without starting it",
        inputSchema: {
          type: "object",
          properties: {
            image: { type: "string", description: "Image name" },
            name: { type: "string", description: "Container name" },
            cmd: { type: "array", items: { type: "string" }, description: "Command" },
          },
          required: ["image"],
        },
      },
      {
        name: "docker_start",
        description: "Start a container",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "Container ID or name" },
          },
          required: ["id"],
        },
      },
      {
        name: "docker_stop",
        description: "Stop a container",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "Container ID or name" },
          },
          required: ["id"],
        },
      },
      {
        name: "docker_restart",
        description: "Restart a container",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "Container ID or name" },
          },
          required: ["id"],
        },
      },
      {
        name: "docker_rm",
        description: "Remove a container",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "Container ID or name" },
            force: { type: "boolean", description: "Force removal" },
          },
          required: ["id"],
        },
      },
      {
        name: "docker_rmi",
        description: "Remove an image",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "Image ID or name" },
            force: { type: "boolean", description: "Force removal" },
          },
          required: ["id"],
        },
      },
      {
        name: "docker_logs",
        description: "Get container logs",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "Container ID or name" },
            tail: { type: "number", description: "Number of lines to show" },
          },
          required: ["id"],
        },
      },
    ],
  };
}

export async function handleCallTool(docker: Docker, name: string, args: any) {
  try {
    switch (name) {
      case "docker_ps": {
        const containers = await docker.listContainers({ all: !!args?.all });
        return {
          content: [{ type: "text", text: JSON.stringify(containers, null, 2) }],
        };
      }

      case "docker_images": {
        const images = await docker.listImages();
        return {
          content: [{ type: "text", text: JSON.stringify(images, null, 2) }],
        };
      }

      case "docker_run": {
        const { image, name: containerName, cmd } = z.object({
          image: z.string(),
          name: z.string().optional(),
          cmd: z.array(z.string()).optional(),
        }).parse(args);

        const container = await docker.createContainer({
          Image: image,
          name: containerName,
          Cmd: cmd,
        });
        await container.start();
        return {
          content: [{ type: "text", text: `Container ${container.id} started.` }],
        };
      }

      case "docker_create": {
        const { image, name: containerName, cmd } = z.object({
          image: z.string(),
          name: z.string().optional(),
          cmd: z.array(z.string()).optional(),
        }).parse(args);

        const container = await docker.createContainer({
          Image: image,
          name: containerName,
          Cmd: cmd,
        });
        return {
          content: [{ type: "text", text: `Container ${container.id} created.` }],
        };
      }

      case "docker_start": {
        const { id } = z.object({ id: z.string() }).parse(args);
        const container = docker.getContainer(id);
        await container.start();
        return { content: [{ type: "text", text: `Started container ${id}` }] };
      }

      case "docker_stop": {
        const { id } = z.object({ id: z.string() }).parse(args);
        const container = docker.getContainer(id);
        await container.stop();
        return { content: [{ type: "text", text: `Stopped container ${id}` }] };
      }

      case "docker_restart": {
        const { id } = z.object({ id: z.string() }).parse(args);
        const container = docker.getContainer(id);
        await container.restart();
        return { content: [{ type: "text", text: `Restarted container ${id}` }] };
      }

      case "docker_rm": {
        const { id, force } = z.object({ id: z.string(), force: z.boolean().optional() }).parse(args);
        const container = docker.getContainer(id);
        await container.remove({ force: !!force });
        return { content: [{ type: "text", text: `Removed container ${id}` }] };
      }

      case "docker_rmi": {
        const { id, force } = z.object({ id: z.string(), force: z.boolean().optional() }).parse(args);
        const image = docker.getImage(id);
        await image.remove({ force: !!force });
        return { content: [{ type: "text", text: `Removed image ${id}` }] };
      }

      case "docker_logs": {
        const { id, tail } = z.object({ id: z.string(), tail: z.number().optional() }).parse(args);
        const container = docker.getContainer(id);
        const logs = await container.logs({
          stdout: true,
          stderr: true,
          tail: tail || 100,
          follow: false,
        });
        return { content: [{ type: "text", text: logs.toString() }] };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error: any) {
    return {
      content: [{ type: "text", text: `Error: ${error.message}` }],
      isError: true,
    };
  }
}

export function createServer(docker: Docker) {
  const server = new Server(
    {
      name: "docker-server",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  /**
   * ツール定義のリスト
   */
  server.setRequestHandler(ListToolsRequestSchema, handleListTools);

  /**
   * ツール実行のハンドラー
   */
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    return handleCallTool(docker, name, args);
  });

  return server;
}

/**
 * サーバーの起動
 */
async function main() {
  const socketPath = process.env.DOCKER_SOCKET_PATH || "/var/run/docker.sock";
  const docker = new Docker({ socketPath });
  const server = createServer(docker);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`Docker MCP Server running on stdio (socket: ${socketPath})`);

  // AP-002: stdin 終了未監視の回避
  process.stdin.on("end", () => {
    console.error("Stdin ended, exiting...");
    process.exit(0);
  });
  process.stdin.on("close", () => {
    console.error("Stdin closed, exiting...");
    process.exit(0);
  });
}

if (process.env.NODE_ENV !== "test") {
  main().catch((error) => {
    console.error("Fatal error in main():", error);
    process.exit(1);
  });
}
