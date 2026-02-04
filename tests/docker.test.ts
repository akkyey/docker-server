import { describe, it, expect, vi, beforeEach } from "vitest";
import { handleCallTool, handleListTools } from "../src/index.js";
import Docker from "dockerode";

// Dockerodeのモック
vi.mock("dockerode", () => {
    const DockerMock = vi.fn().mockImplementation(function () {
        return {
            listContainers: vi.fn(),
            listImages: vi.fn(),
            getContainer: vi.fn(),
            getImage: vi.fn(),
            createContainer: vi.fn(),
        };
    });
    return {
        default: DockerMock,
        Docker: DockerMock,
    };
});

describe("Docker MCP Server Logic", () => {
    let mockDocker: any;

    beforeEach(() => {
        vi.clearAllMocks();
        mockDocker = new Docker();
    });

    it("handleListTools should return all 10 tools", async () => {
        const response = await handleListTools();
        expect(response.tools).toHaveLength(10);
        const names = response.tools.map(t => t.name);
        expect(names).toContain("docker_ps");
        expect(names).toContain("docker_create");
        expect(names).toContain("docker_run");
    });

    it("docker_ps should call listContainers", async () => {
        mockDocker.listContainers.mockResolvedValue([{ Id: "123", Names: ["/test"] }]);
        const response = await handleCallTool(mockDocker, "docker_ps", { all: true });
        expect(mockDocker.listContainers).toHaveBeenCalledWith({ all: true });
        expect(response.content[0].text).toContain("123");
    });

    it("docker_images should call listImages", async () => {
        mockDocker.listImages.mockResolvedValue([{ Id: "img-1", RepoTags: ["tag1"] }]);
        const response = await handleCallTool(mockDocker, "docker_images", {});
        expect(mockDocker.listImages).toHaveBeenCalled();
        expect(response.content[0].text).toContain("img-1");
    });

    it("docker_run should call createContainer and start", async () => {
        const mockContainer = {
            id: "run-id",
            start: vi.fn().mockResolvedValue({}),
        };
        mockDocker.createContainer.mockResolvedValue(mockContainer);
        const response = await handleCallTool(mockDocker, "docker_run", { image: "alpine" });
        expect(mockDocker.createContainer).toHaveBeenCalled();
        expect(mockContainer.start).toHaveBeenCalled();
        expect(response.content[0].text).toContain("run-id");
    });

    it("docker_create should call createContainer but NOT start", async () => {
        const mockContainer = {
            id: "create-id",
            start: vi.fn().mockResolvedValue({}),
        };
        mockDocker.createContainer.mockResolvedValue(mockContainer);
        const response = await handleCallTool(mockDocker, "docker_create", { image: "alpine" });
        expect(mockDocker.createContainer).toHaveBeenCalled();
        expect(mockContainer.start).not.toHaveBeenCalled();
        expect(response.content[0].text).toContain("create-id");
    });

    it("docker_start should call start", async () => {
        const mockContainer = { start: vi.fn().mockResolvedValue({}) };
        mockDocker.getContainer.mockReturnValue(mockContainer);
        await handleCallTool(mockDocker, "docker_start", { id: "c1" });
        expect(mockDocker.getContainer).toHaveBeenCalledWith("c1");
        expect(mockContainer.start).toHaveBeenCalled();
    });

    it("docker_stop should call stop on the container", async () => {
        const mockContainer = { stop: vi.fn().mockResolvedValue({}) };
        mockDocker.getContainer.mockReturnValue(mockContainer);
        await handleCallTool(mockDocker, "docker_stop", { id: "123" });
        expect(mockDocker.getContainer).toHaveBeenCalledWith("123");
        expect(mockContainer.stop).toHaveBeenCalled();
    });

    it("docker_restart should call restart", async () => {
        const mockContainer = { restart: vi.fn().mockResolvedValue({}) };
        mockDocker.getContainer.mockReturnValue(mockContainer);
        await handleCallTool(mockDocker, "docker_restart", { id: "c1" });
        expect(mockDocker.getContainer).toHaveBeenCalledWith("c1");
        expect(mockContainer.restart).toHaveBeenCalled();
    });

    it("docker_rm should call remove", async () => {
        const mockContainer = { remove: vi.fn().mockResolvedValue({}) };
        mockDocker.getContainer.mockReturnValue(mockContainer);
        await handleCallTool(mockDocker, "docker_rm", { id: "c1", force: true });
        expect(mockDocker.getContainer).toHaveBeenCalledWith("c1");
        expect(mockContainer.remove).toHaveBeenCalledWith({ force: true });
    });

    it("docker_rmi should call remove", async () => {
        const mockImage = { remove: vi.fn().mockResolvedValue({}) };
        mockDocker.getImage.mockReturnValue(mockImage);
        await handleCallTool(mockDocker, "docker_rmi", { id: "i1", force: true });
        expect(mockDocker.getImage).toHaveBeenCalledWith("i1");
        expect(mockImage.remove).toHaveBeenCalledWith({ force: true });
    });

    it("docker_logs should call logs", async () => {
        const mockContainer = { logs: vi.fn().mockResolvedValue(Buffer.from("logs")) };
        mockDocker.getContainer.mockReturnValue(mockContainer);
        const response = await handleCallTool(mockDocker, "docker_logs", { id: "123" });
        expect(mockContainer.logs).toHaveBeenCalled();
        expect(response.content[0].text).toBe("logs");
    });

    it("should handle errors gracefully", async () => {
        mockDocker.listContainers.mockRejectedValue(new Error("Docker Error"));
        const response = await handleCallTool(mockDocker, "docker_ps", {});
        expect(response.isError).toBe(true);
        expect(response.content[0].text).toContain("Error: Docker Error");
    });
});
