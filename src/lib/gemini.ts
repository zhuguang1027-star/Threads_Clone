import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

export interface AnalysisResult {
  tags: string[];
  examples: string[];
  summary: string;
}

export async function analyzeTone(text: string): Promise<AnalysisResult> {
  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `다음 텍스트를 분석하여 작성자의 말투와 문체 특징을 파악해주세요.\n\n${text}`,
    config: {
      systemInstruction: "당신은 텍스트의 말투와 문체를 분석하는 전문가입니다. 주어진 텍스트에서 작성자의 고유한 특징(예: 짧은 문장 선호, 구어체 혼용, 질문형 마무리, 이모지 없음 등)을 파악하고, 이를 잘 보여주는 원문 예시 문장 2~3개를 추출하세요.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          tags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "말투 특징을 나타내는 태그 목록 (예: '짧은 문장 선호', '구어체 혼용')",
          },
          examples: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "특징을 잘 보여주는 원문 예시 문장 2~3개",
          },
          summary: {
            type: Type.STRING,
            description: "말투에 대한 전반적인 요약 설명",
          },
        },
        required: ["tags", "examples", "summary"],
      },
    },
  });

  const jsonStr = response.text?.trim() || "{}";
  return JSON.parse(jsonStr) as AnalysisResult;
}

export async function generateTextWithTone(
  topic: string,
  length: "짧게" | "보통" | "길게",
  analysisResult: AnalysisResult
): Promise<string> {
  const lengthInstruction = 
    length === "짧게" ? "약 200자 내외로 짧게 작성하세요." :
    length === "보통" ? "약 500자 내외로 중간 길이로 작성하세요." :
    "약 1000자 내외로 길고 상세하게 작성하세요.";

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: `다음 주제에 대해 글을 작성해주세요: "${topic}"\n\n${lengthInstruction}`,
    config: {
      systemInstruction: `당신은 주어진 말투 특징을 완벽하게 모방하여 글을 작성하는 AI입니다. 다음은 모방해야 할 말투의 특징입니다.\n\n요약: ${analysisResult.summary}\n특징 태그: ${analysisResult.tags.join(", ")}\n예시 문장:\n${analysisResult.examples.map(e => `- ${e}`).join("\n")}\n\n이러한 특징과 예시 문장의 스타일을 최대한 살려서 자연스럽게 글을 작성하세요.`,
    },
  });

  return response.text || "";
}
