import Docker from "dockerode";
import { handleCallTool } from "../src/index.js";

async function verify() {
    const docker = new Docker({ socketPath: "/var/run/docker.sock" });
    console.log("🚀 Starting Robust Real-World Verification...");

    const assertSuccess = (result: any, label: string) => {
        const text = result.content[0].text;
        if (text.includes("Error:") || text.includes("fail")) {
            console.error(`❌ ${label} FAILED: ${text}`);
            process.exit(1);
        }
        console.log(`✅ ${label} success: ${text.substring(0, 100)}${text.length > 100 ? '...' : ''}`);
        return text;
    };

    try {
        // 1. docker_images
        const imagesRes = await handleCallTool(docker, "docker_images", {});
        assertSuccess(imagesRes, "docker_images");

        // 2. docker_ps
        const psRes = await handleCallTool(docker, "docker_ps", { all: true });
        assertSuccess(psRes, "docker_ps");

        // 3. docker_run (use hello-world because it's already pulled)
        const runRes = await handleCallTool(docker, "docker_run", { image: "hello-world", name: "mcp-test-hello" });
        assertSuccess(runRes, "docker_run");

        // Result text is "Container <id> started." Extract ID
        const match = runRes.content[0].text.match(/Container ([a-f0-9]+) started/);
        const containerId = match ? match[1] : "mcp-test-hello";

        // 4. docker_logs
        const logsRes = await handleCallTool(docker, "docker_logs", { id: containerId });
        assertSuccess(logsRes, "docker_logs");

        // 5. docker_rm
        const rmRes = await handleCallTool(docker, "docker_rm", { id: containerId });
        assertSuccess(rmRes, "docker_rm");

        console.log("\n✨ ALL CORE TOOLS VERIFIED IN REAL ENVIRONMENT!");
    } catch (error) {
        console.error("❌ Unexpected Error during verification:", error);
        process.exit(1);
    }
}

verify();
