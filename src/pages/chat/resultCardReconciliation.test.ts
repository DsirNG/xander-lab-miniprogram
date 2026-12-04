import { describe, expect, it } from "vitest";
import type { AgentMessage } from "@/api/agent";
import { restoreResultMessages, upsertResultMessages } from "./resultCardModel";

const message = (runVersion: number, invocationId: string, result: unknown, id = -1): AgentMessage => ({
    id, conversationId: 7, runVersion, role: "tool", kind: "tool_result",
    content: JSON.stringify({ tool: "query_posts", invocationId, result }), createdAt: "",
});
const event = (id: number, runVersion: number, invocationId: string, result: unknown) => ({
    id, runVersion, eventType: "tool_result",
    dataContent: JSON.stringify({ tool: "query_posts", invocationId, result }),
});

describe("durable and live card reconciliation", () => {
    it("updates the same invocation in place instead of keeping an earlier result", () => {
        const cards = upsertResultMessages([message(1, "a", { total: 0 }, -10)],
            [message(1, "a", { total: 2 }, -11)]);
        expect(cards).toHaveLength(1);
        expect(cards[0].id).toBe(-10);
        expect(JSON.parse(cards[0].content).result.total).toBe(2);
    });
    it("does not merge different invocations of the same tool or different turns", () => {
        expect(upsertResultMessages([], [message(1, "a", {}), message(1, "b", {}), message(2, "a", {})])).toHaveLength(3);
    });
    it("restores the latest durable event even when transport order is reversed", () => {
        const cards = restoreResultMessages([], [event(12, 1, "a", { total: 2 }), event(11, 1, "a", { total: 0 })], 7);
        expect(cards).toHaveLength(1);
        expect(JSON.parse(cards[0].content).result.total).toBe(2);
    });
    it("updates an existing snapshot card without adding another card on reconnect", () => {
        const original = message(1, "a", { total: 0 }, 40);
        const replay = [event(12, 1, "a", { total: 2 })];
        const once = restoreResultMessages([original], replay, 7);
        const twice = restoreResultMessages(once, replay, 7);
        expect(twice).toEqual(once);
        expect(twice).toHaveLength(1);
        expect(twice[0].id).toBe(40);
        expect(JSON.parse(twice[0].content).result.total).toBe(2);
        expect(JSON.parse(original.content).result.total).toBe(0);
    });
    it("keeps results with their own user turn and replaces repeated artifact delivery", () => {
        const users = [1, 2].flatMap<AgentMessage>(runVersion => [
            { id: runVersion * 10, conversationId: 7, runVersion, role: "user", kind: "message", content: "query", createdAt: "" },
            { id: runVersion * 10 + 1, conversationId: 7, runVersion, role: "assistant", kind: "answer", content: "done", createdAt: "" },
        ]);
        expect(restoreResultMessages(users, [event(2, 2, "b", {}), event(1, 1, "a", {})], 7).map(m => m.id))
            .toEqual([10, -1, 11, 20, -2, 21]);
        const artifact: AgentMessage = { id: -4, conversationId: 7, runVersion: 1, role: "assistant", kind: "artifact", createdAt: "", content: '{"id":"doc-a","name":"first"}' };
        const cards = upsertResultMessages([artifact], [{ ...artifact, id: -5, content: '{"id":"doc-a","name":"saved"}' }]);
        expect(cards).toHaveLength(1);
        expect(JSON.parse(cards[0].content).name).toBe("saved");
    });
});

it('restores tool-only turns before the following user message', () => {
  const users: AgentMessage[] = [1, 2].map(runVersion => ({ id: runVersion * 10, conversationId: 7, runVersion, role: 'user', kind: 'message', content: 'query', createdAt: '' }))
  const cards = restoreResultMessages(users, [event(3, 1, 'tool-only', {})], 7)
  expect(cards.map(message => message.id)).toEqual([10, -3, 20])
})

it('skips non-failed document and skill deliveries on restore while keeping failed outcomes', () => {
  const events = [
    { id: 1, runVersion: 1, eventType: 'tool_result', dataContent: JSON.stringify({ tool: 'generate_document', invocationId: 'doc-1', result: { ok: true } }) },
    { id: 2, runVersion: 1, eventType: 'tool_result', dataContent: JSON.stringify({ tool: 'read_skill', invocationId: 'skill-1', result: { ok: true } }) },
    { id: 3, runVersion: 1, eventType: 'tool_result', dataContent: JSON.stringify({ tool: 'convert_document', invocationId: 'doc-2', error: 'Convert failed', result: { ok: false } }) },
  ]
  const cards = restoreResultMessages([], events, 7)
  expect(cards).toHaveLength(1)
  expect(cards[0].toolName).toBe('convert_document')
})
