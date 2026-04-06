import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function analyzeClassroomImage(base64Image: string): Promise<AnalysisResult> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            { text: "Analyze this classroom image for student attention levels. Provide an overall attention score (0-100), a brief summary of engagement, and 3 actionable recommendations for the teacher. Return the response in JSON format." },
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: base64Image,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.NUMBER },
            summary: { type: Type.STRING },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            studentStates: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  studentId: { type: Type.STRING },
                  state: { type: Type.STRING, enum: ["focused", "distracted", "idle"] },
                  confidence: { type: Type.NUMBER }
                },
                required: ["studentId", "state", "confidence"]
              }
            }
          },
          required: ["overallScore", "summary", "recommendations"]
        },
      },
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return {
      overallScore: 75,
      summary: "Analysis failed, showing default data.",
      recommendations: ["Ensure students are facing forward.", "Check for mobile phone usage.", "Encourage participation."],
      studentStates: []
    };
  }
}
