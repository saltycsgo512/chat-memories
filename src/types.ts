export interface MemoryRow {
  id: string;
  content: string;
  created_at: number;
}

export type OpenAiTool = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};
