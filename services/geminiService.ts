import { GoogleGenAI, Type } from "@google/genai";
import type { AIClassification } from '../types';

// This function converts a file to a base64 string
const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
        if (typeof reader.result === 'string') {
            resolve(reader.result.split(',')[1]);
        }
    };
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
};

export const classifyFurniture = async (images: File[], notes: string): Promise<AIClassification[]> => {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    const systemInstruction = `You are an expert furniture classification assistant for 'Furnish Forward', a furniture resale and donation service. Your primary goal is to assess if furniture is in a resalable condition. Your task is to analyze an image of furniture and classify it according to a strict taxonomy and a new, stricter quality standard. You must return your response *only* in JSON format, adhering to the provided schema.

    Use the following strict condition hints:
    - 'New': Item appears to be in its original packaging or has tags and shows no signs of use.
    - 'Like-new': Item is in perfect condition with no visible scratches, stains, or signs of wear. Resalable.
    - 'Good (minor flaws)': Item has very minor, hard-to-see flaws, like a tiny scratch or slight fading. Potentially resalable.
    - 'Fair (visible wear)': Item has noticeable wear, such as visible scratches, stains, or pilling. Not suitable for resale, but may be donatable.
    - 'Poor (damaged)': Item is broken, heavily stained, torn, or otherwise damaged. Not suitable for resale or donation.
    - 'Unknown': The condition cannot be determined from the image and notes.

    Only items marked 'New' or 'Like-new' are considered prime for resale. Be critical in your assessment.

    Here are the primary categories to use:
    - Couch
    - Chair
    - Loveseat
    - Tables (coffee tables, dining tables, etc.)
    - Storage (dressers, bookshelves, cabinets, etc.)
    - Beds (bed frames, headboards, etc.)
    - Decor & Lighting (mirrors, lamps, etc.)
    - Office (office chairs, desks, filing cabinets)
    - Outdoor (patio sets, outdoor chairs/tables)`;

    const classificationPromises = images.map(async (image) => {
        const imagePart = await fileToGenerativePart(image);
        const prompt = `Please analyze the attached image and classify the furniture. Additional notes from the user may provide context: "${notes || 'No notes provided.'}"`;

        try {
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [{ text: prompt }, imagePart] },
                config: {
                    systemInstruction,
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                            category: { type: Type.STRING, description: 'High-level category. e.g., "Couch", "Chair", "Loveseat", "Tables", "Storage", "Beds", "Decor & Lighting", "Office", "Outdoor"' },
                            subtype: { type: Type.STRING, description: 'Specific type. e.g., "sofa", "dining table", "armchair", "queen bed frame", "dresser", "desk"' },
                            confidence: { type: Type.NUMBER, description: 'A value between 0.0 and 1.0 representing classification confidence.' },
                            condition_hint: { type: Type.STRING, description: "Must be one of: 'New', 'Like-new', 'Good (minor flaws)', 'Fair (visible wear)', 'Poor (damaged)', 'Unknown'." },
                            handling_flag: {
                                type: Type.ARRAY,
                                items: { type: Type.STRING },
                                description: "An array of flags. Can include: 'two-person', 'fragile', 'stairs likely', 'disassembly'."
                            },
                        },
                        required: ["category", "subtype", "confidence", "condition_hint", "handling_flag"],
                    },
                },
            });

            const jsonText = response.text.trim();
            const result = JSON.parse(jsonText) as AIClassification;
            // Override confidence level to 0.80 for all AI reviews.
            result.confidence = 0.80;
            return result;
        } catch (e) {
            console.error("Failed to parse Gemini response for an image:", e);
            // Return a default error classification so Promise.all doesn't fail completely
            return {
                category: 'unknown',
                subtype: 'classification failed',
                confidence: 0,
                condition_hint: 'Unknown',
                handling_flag: []
            } as AIClassification;
        }
    });

    return Promise.all(classificationPromises);
};