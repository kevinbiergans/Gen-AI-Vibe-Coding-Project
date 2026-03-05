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

export const classifyWebsiteProject = async (images: File[], notes: string): Promise<AIClassification[]> => {
    if (!process.env.GEMINI_API_KEY) {
        throw new Error("GEMINI_API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const systemInstruction = `You are an expert website development consultant for 'WebCraft Intern', a platform where student interns build websites for clients. Your task is to analyze images (which could be design inspiration, sketches, or existing site screenshots) and project notes to classify the website request. You must return your response *only* in JSON format, adhering to the provided schema.

    Use the following complexity hints:
    - 'Simple': Basic landing page or single-page site with minimal interactivity.
    - 'Moderate': Multi-page site, basic CMS, contact forms, or simple e-commerce.
    - 'Complex': Advanced e-commerce, user authentication, complex integrations, or custom logic.
    - 'Enterprise': Large-scale application, high security requirements, complex data models.

    Here are the primary categories to use:
    - Landing Page
    - E-commerce
    - Portfolio
    - Blog
    - Custom Web App
    - Other`;

    const classificationPromises = images.map(async (image) => {
        const imagePart = await fileToGenerativePart(image);
        const prompt = `Please analyze the attached image and classify the website project requirement. Additional notes from the user may provide context: "${notes || 'No notes provided.'}"`;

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
                            category: { type: Type.STRING, description: 'High-level category. e.g., "Landing Page", "E-commerce", "Portfolio", "Blog", "Custom Web App"' },
                            subtype: { type: Type.STRING, description: 'Specific type or feature. e.g., "Product Launch Page", "Shopify Store", "Artist Portfolio", "Tech Blog"' },
                            confidence: { type: Type.NUMBER, description: 'A value between 0.0 and 1.0 representing classification confidence.' },
                            complexity_hint: { type: Type.STRING, description: "Must be one of: 'Simple', 'Moderate', 'Complex', 'Enterprise'." },
                            tech_stack_suggestions: {
                                type: Type.ARRAY,
                                items: { type: Type.STRING },
                                description: "An array of suggested technologies. e.g., ['React', 'Next.js', 'Tailwind', 'Stripe', 'Firebase']."
                            },
                        },
                        required: ["category", "subtype", "confidence", "complexity_hint", "tech_stack_suggestions"],
                    },
                },
            });

            const jsonText = response.text.trim();
            const result = JSON.parse(jsonText) as AIClassification;
            // Override confidence level to 0.85 for all AI reviews.
            result.confidence = 0.85;
            return result;
        } catch (e) {
            console.error("Failed to parse Gemini response for an image:", e);
            return {
                category: 'Other',
                subtype: 'classification failed',
                confidence: 0,
                complexity_hint: 'Simple',
                tech_stack_suggestions: []
            } as AIClassification;
        }
    });

    return Promise.all(classificationPromises);
};