import { GoogleGenAI, Type, Modality } from "@google/genai";
import { ChannelDetails, Video, ScriptModificationAction, CompetitorChannelData, CompetitiveReport, CommentAnalysis } from "../types";

let ai: GoogleGenAI | null = null;

export const setGeminiApiKey = (key: string) => {
    if (key) {
        ai = new GoogleGenAI({ apiKey: key });
    } else {
        ai = null;
    }
};

export interface ChannelAnalysis {
    performanceSummary: string;
    niche: string;
    improvementSuggestions: string[];
    earningsEstimate: string;
    bestVideos: { title: string; reason: string; }[];
    worstVideos: { title: string; reason: string; }[];
}

export interface VideoCreationPackage {
    description: string;
    tags: string[];
    thumbnailIdeas: string[];
}

export interface ThumbnailAnalysis {
    clarityCritique: string;
    emotionCritique: string;
    compositionCritique: string;
    improvementSuggestions: string[];
    alternativeIdeas: string[];
}

const handleGeminiRequest = async <T>(request: () => Promise<T>): Promise<T> => {
    if (!ai) {
        throw new Error('Gemini API key is not set. Please set it via the "Manage API Key" button.');
    }
    try {
        return await request();
    } catch (error: any) {
        console.error("Gemini API Error:", error);

        let userMessage = "An unexpected AI error occurred. Please try again.";
        const errorMessage = error.toString();
        
        let errorBody = null;
        try {
            // Errors from the client library often have a message that is a JSON string.
            errorBody = JSON.parse(error.message);
        } catch (e) {
            // Not a JSON error message string, proceed with string matching.
        }

        const messageToCheck = (errorBody?.error?.message || errorMessage).toLowerCase();

        if (messageToCheck.includes("quota") || errorMessage.includes("429") || errorMessage.includes("RESOURCE_EXHAUSTED")) {
             userMessage = "Gemini API quota exceeded. Please check your billing details in your Google Cloud project or try again later.";
        } else if (messageToCheck.includes("api key not valid")) {
             userMessage = "The provided API Key is not valid for the Gemini API. Please check it and try again.";
        } else if (messageToCheck.includes("access not configured") || messageToCheck.includes("permission denied")) {
             userMessage = "Access to the Gemini API (Generative Language API) has not been enabled for this project. Please enable it in the Google Cloud Console.";
        } else if (messageToCheck.includes("model not found")) {
            userMessage = "The AI model is currently unavailable or could not be found. Please try again later.";
        } else if (errorBody?.error?.message) {
            userMessage = `AI Error: ${errorBody.error.message}`;
        } else {
            userMessage = `AI Error: ${errorMessage.substring(0, 250)}...`;
        }
        
        throw new Error(userMessage);
    }
};


export const findChannelEmail = async (channelName: string, channelDescription: string): Promise<string> => {
    return handleGeminiRequest(async () => {
        const prompt = `Based on the popular YouTube channel named "${channelName}", predict its most likely business/contact email address. 
        Here is the channel description for context: "${channelDescription}".
        Common patterns are contact@[channeldomain].com, hello@[channeldomain].com, or business.channelname@gmail.com.
        Look for email addresses mentioned in the description.
        Return only the email address as a string. If a plausible email cannot be determined, return "N/A".`;

        const response = await ai!.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        email: { type: Type.STRING, description: "The predicted email address." }
                    }
                }
            }
        });
        const jsonText = response.text.trim();
        const result = JSON.parse(jsonText) as { email: string };
        return result.email || "N/A";
    });
};

export const generateChannelAnalysis = async (channel: ChannelDetails, videos: Video[]): Promise<ChannelAnalysis> => {
     return handleGeminiRequest(async () => {
        const videoDataSummary = videos.slice(0, 10).map(v => ({
            title: v.title,
            views: v.viewCount,
            likes: v.likeCount,
            comments: v.commentCount,
            published: v.publishedAt,
        }));

        const prompt = `
            As a YouTube channel growth expert, provide a detailed analysis for a content creator about the channel "${channel.channelName}".
            The channel has ${channel.subscriberCount.toLocaleString()} subscribers and ${channel.videoCount.toLocaleString()} total videos.
            Channel description: "${channel.description}"
            Here is data from some of their recent videos: ${JSON.stringify(videoDataSummary)}

            Based on this information, provide a concise but insightful analysis. Identify the best and worst performing videos from the list provided based on view-to-like ratios and comment engagement, not just raw views.

            Return the analysis in a structured JSON object.
        `;
        
        const response = await ai!.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        performanceSummary: { type: Type.STRING, description: "A brief summary of the channel's current performance." },
                        niche: { type: Type.STRING, description: "The primary niche or topic of the channel." },
                        improvementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Actionable suggestions for improvement." },
                        earningsEstimate: { type: Type.STRING, description: "An estimated monthly or yearly earnings potential, expressed as a range." },
                        bestVideos: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, reason: { type: Type.STRING } } }, description: "The top 2-3 performing videos and why." },
                        worstVideos: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, reason: { type: Type.STRING } } }, description: "The 2-3 underperforming videos and potential reasons." }
                    },
                    required: ["performanceSummary", "niche", "improvementSuggestions", "earningsEstimate", "bestVideos", "worstVideos"]
                }
            }
        });
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as ChannelAnalysis;
    });
};

export const generateCompetitiveReport = async (channels: CompetitorChannelData[]): Promise<CompetitiveReport> => {
    if (channels.length < 2) throw new Error('At least two channels are required for a competitive report.');

    return handleGeminiRequest(async () => {
        const myChannel = channels[0];
        const competitors = channels.slice(1);

        const prompt = `
            You are a world-class YouTube growth strategist. A client has provided you with data for their channel and their main competitors.
            Your task is to conduct a SWOT (Strengths, Weaknesses, Opportunities, Threats) analysis for the client's channel based on this data.

            **Client's Channel (My Channel):**
            - Name: ${myChannel.channelName}
            - Subscribers: ${myChannel.subscriberCount.toLocaleString()}
            - Total Videos: ${myChannel.videoCount.toLocaleString()}
            - Average Views per Video: ${myChannel.avgViewsPerVideo.toLocaleString()}

            **Competitor Data:**
            ${competitors.map(c => `- Name: ${c.channelName}, Subscribers: ${c.subscriberCount.toLocaleString()}, Total Videos: ${c.videoCount.toLocaleString()}, Avg Views/Video: ${c.avgViewsPerVideo.toLocaleString()}`).join('\n')}

            Based *only* on the quantitative data provided, generate a concise and actionable report in a structured JSON format.
            - **Strengths:** What are the client's clear advantages? (e.g., higher avg. views despite fewer subs).
            - **Weaknesses:** Where is the client lagging behind? (e.g., lower video count, indicating less content).
            - **Opportunities:** What potential strategies could the client pursue? (e.g., if avg. views are high, there's an opportunity to increase upload frequency).
            - **Threats:** What are the main competitive pressures? (e.g., a competitor has a much larger subscriber base).
            - **Summary:** A brief, high-level summary of the competitive landscape and the client's position.
        `;

        const response = await ai!.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        strengths: { type: Type.ARRAY, items: { type: Type.STRING }, description: "The client's strengths compared to competitors." },
                        weaknesses: { type: Type.ARRAY, items: { type: Type.STRING }, description: "The client's weaknesses compared to competitors." },
                        opportunities: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Potential opportunities for the client's channel." },
                        threats: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Competitive threats to the client's channel." },
                        summary: { type: Type.STRING, description: "A high-level summary of the analysis." }
                    },
                    required: ["strengths", "weaknesses", "opportunities", "threats", "summary"]
                }
            }
        });
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as CompetitiveReport;
    });
};


export const generateVideoTitles = async (category: string, userInput: string): Promise<string[]> => {
    return handleGeminiRequest(async () => {
        const prompt = `
            You are a viral YouTube title generation expert.
            Generate a list of 7 catchy, SEO-friendly, and highly clickable titles for a YouTube video.
            The video is in the "${category}" category.
            The user's idea or keyword is: "${userInput}".
            The titles should be diverse in style (e.g., some questions, some lists, some with a sense of urgency or curiosity).
            Return the titles as a JSON object with a single key "titles" containing an array of strings.
        `;
        const response = await ai!.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        titles: { type: Type.ARRAY, items: { type: Type.STRING } }
                    },
                    required: ["titles"]
                }
            }
        });
        const jsonText = response.text.trim();
        const result = JSON.parse(jsonText) as { titles: string[] };
        return result.titles || [];
    });
};


export const generateVideoDescription = async (title: string, category: string): Promise<VideoCreationPackage> => {
    return handleGeminiRequest(async () => {
        const prompt = `
            You are a top-tier YouTube content strategist and SEO expert. Your task is to create a complete, optimized content package for a video.
            Video Title: "${title}"
            Video Category: "${category}"

            Generate the following package:

            1.  **Video Description:**
                - Write a highly engaging and SEO-optimized description (around 150-250 words).
                - **Structure:**
                    - **Hook (1-2 sentences):** Immediately grab attention and state the video's core value proposition. Use emojis.
                    - **Detailed Summary (2-3 sentences):** Expand on the hook, explaining what the video covers and who it's for. Naturally weave in 2-3 primary keywords related to the title.
                    - **Value Proposition (Bulleted list):** Use 3-4 bullet points (with emojis) to highlight key takeaways or what the viewer will learn.
                    - **Resources & Links (Placeholder section):** Include a section with placeholders like "[YOUR WEBSITE/PRODUCT]" and "[YOUR SOCIAL MEDIA LINKS]".
                    - **Call to Action (CTA):** A friendly closing paragraph encouraging viewers to like, subscribe, and comment with a specific question to boost engagement.
                - **Tone:** Conversational, enthusiastic, and authoritative.

            2.  **SEO Tags:**
                - Provide a list of 15 highly relevant tags.
                - Include a mix of broad, specific (long-tail), and channel-related keywords.

            3.  **High-CTR Thumbnail Concepts:**
                - Generate 3 distinct, creative, and high-CTR thumbnail concepts.
                - Each concept must be a detailed, visually descriptive prompt for an AI image generator.
                - **Instructions for Prompts:**
                    - **Style:** Photorealistic, vibrant, high-contrast, and dynamic.
                    - **Composition:** Use close-ups and dramatic angles. Feature expressive human faces showing strong emotions (shock, excitement, curiosity) when relevant.
                    - **Text Overlays:** Include short, bold, and easy-to-read text that complements the video title and sparks curiosity.
                    - **Visual Cues:** IMPORTANT: When appropriate, incorporate visual elements like bright red arrows, circles, or glowing outlines to draw attention to a specific part of the image. This is a key part of creating a "YouTube-style" thumbnail.
                - **Example:** "Dramatic close-up of a chef with a shocked expression looking at a perfectly golden-brown loaf of sourdough bread. A bright red arrow points from the chef's eyes to the bread. Bold, yellow text overlay at the top reads 'MY BEST BREAD?!'. Steam rises from the bread, background is a rustic kitchen."

            Return this entire package as a single, structured JSON object.
        `;
        
        const response = await ai!.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        description: { type: Type.STRING, description: "The full YouTube video description, formatted with paragraphs and emojis." },
                        tags: { type: Type.ARRAY, items: { type: Type.STRING }, description: "A list of SEO tags." },
                        thumbnailIdeas: { type: Type.ARRAY, items: { type: Type.STRING }, description: "A list of creative thumbnail concepts." }
                    },
                    required: ["description", "tags", "thumbnailIdeas"]
                }
            }
        });
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as VideoCreationPackage;
    });
};

export const generateVideoScript = async (title: string, description: string): Promise<string> => {
    return handleGeminiRequest(async () => {
        const prompt = `
            You are an expert YouTube scriptwriter. Your task is to create an engaging video script based on the provided title and description.
            The script should be well-structured with clear sections:
            1.  **Hook:** A captivating opening (1-2 sentences) to grab the viewer's attention immediately.
            2.  **Intro:** Briefly introduce the topic and what the viewer will learn or see.
            3.  **Main Content:** Break down the core topic into 3-4 clear, concise points or segments. Provide detail for each point.
            4.  **Call to Action (CTA):** Gently remind the viewer to like, subscribe, and comment.
            5.  **Outro:** A quick summary and a friendly sign-off.

            The tone should be conversational and easy to follow. Use simple language.

            **Video Title:** "${title}"
            **Video Description:** "${description}"

            Return ONLY the complete script as a single block of formatted text.
        `;
        
        const response = await ai!.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });
        return response.text;
    });
};

export const modifyVideoScript = async (script: string, action: ScriptModificationAction, tone?: string): Promise<string> => {
    return handleGeminiRequest(async () => {
        let instruction = '';
        switch (action) {
            case 'LENGTHEN':
                instruction = 'Make the following script about 25% longer by adding more detail and examples. Keep the core structure.';
                break;
            case 'SHORTEN':
                instruction = 'Make the following script about 25% shorter by being more concise. Keep the core structure and key points.';
                break;
            case 'IMPROVE':
                instruction = 'Improve the following script. Make it more engaging, improve the flow, and strengthen the language. Keep the overall message the same.';
                break;
            case 'NEW_HOOK':
                instruction = 'Rewrite ONLY the "Hook" and "Intro" of the following script to be more captivating and attention-grabbing. Return the full script with the updated beginning.';
                break;
            case 'NEW_CTA':
                instruction = 'Rewrite ONLY the "Call to Action" and "Outro" of the following script to be more persuasive and clear. Return the full script with the updated ending.';
                break;
            case 'CHANGE_TONE':
                if (tone) {
                     instruction = `Rewrite the following script to have a more "${tone}" tone. Adjust the language, phrasing, and examples to fit this new tone while preserving the core information.`;
                } else {
                    throw new Error("A tone must be provided to change the tone.");
                }
                break;
        }

        const prompt = `
            You are an expert YouTube script editor. Your task is to modify the provided script based on the user's instruction.
            Return ONLY the complete, rewritten script as a single block of formatted text. Do not add any extra commentary or explanations.

            Instruction:
            ---
            ${instruction}
            ---

            Original Script:
            ---
            ${script}
            ---
        `;

        const response = await ai!.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });
        return response.text;
    });
};

export const generateThumbnailImage = async (prompt: string): Promise<string> => {
    return handleGeminiRequest(async () => {
        const response = await ai!.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: `Masterpiece YouTube thumbnail, designed for maximum click-through rate. Style: photorealistic, vibrant colors, extremely high contrast, dramatic lighting. Incorporate elements like bold text overlays, and if the prompt mentions them, include eye-catching graphics like red arrows or circles. The overall composition should be clean but highly engaging. Content: ${prompt}`,
            config: {
                numberOfImages: 1,
                outputMimeType: 'image/jpeg',
                aspectRatio: '16:9',
            },
        });
        
        if (response.generatedImages && response.generatedImages.length > 0) {
            return response.generatedImages[0].image.imageBytes;
        }
        
        throw new Error("The AI model did not return an image. This might be due to safety filters or a temporary issue.");
    });
};

export const analyzeThumbnail = async (imageBase64: string, imageMimeType: string): Promise<ThumbnailAnalysis> => {
    return handleGeminiRequest(async () => {
        const imagePart = {
            inlineData: {
                mimeType: imageMimeType,
                data: imageBase64,
            },
        };

        const textPart = {
            text: `
            As a world-class YouTube thumbnail design expert with a deep understanding of what drives high click-through rates (CTR), analyze the provided thumbnail image. Your critique should be sharp, insightful, and actionable for a content creator. Provide your analysis in a structured JSON format.

            Your analysis must cover these three core areas:
            1.  **Clarity:** Is the subject immediately obvious? Is the text (if any) large, high-contrast, and easy to read on a mobile device in under 2 seconds?
            2.  **Emotion:** Does the thumbnail evoke a strong emotion like curiosity, excitement, shock, or urgency? Are facial expressions (if present) clear and impactful?
            3.  **Composition:** How is the visual hierarchy? Does it guide the viewer's eye? Is it too cluttered or too simple? Does it use visual cues like arrows or circles effectively?

            Based on your critique, provide:
            - A list of concrete, actionable improvement suggestions.
            - A list of 3 distinct, creative alternative thumbnail concepts that could potentially perform better.
            `
        };

        const response = await ai!.models.generateContent({
            model: "gemini-2.5-flash",
            contents: { parts: [imagePart, textPart] },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        clarityCritique: { type: Type.STRING, description: "Critique of the thumbnail's clarity and readability." },
                        emotionCritique: { type: Type.STRING, description: "Critique of the thumbnail's emotional impact." },
                        compositionCritique: { type: Type.STRING, description: "Critique of the thumbnail's composition and visual hierarchy." },
                        improvementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Actionable suggestions for improvement." },
                        alternativeIdeas: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Creative alternative thumbnail concepts." }
                    },
                    required: ["clarityCritique", "emotionCritique", "compositionCritique", "improvementSuggestions", "alternativeIdeas"]
                }
            }
        });

        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as ThumbnailAnalysis;
    });
};

export const generateImprovedThumbnail = async (
    originalImageBase64: string,
    originalImageMimeType: string,
    suggestions: string[]
): Promise<string> => {
    return handleGeminiRequest(async () => {
        const imagePart = {
            inlineData: {
                mimeType: originalImageMimeType,
                data: originalImageBase64,
            },
        };

        const promptText = `
            You are an expert YouTube thumbnail designer.
            Your task is to edit the provided thumbnail image based on the following user-selected suggestions for improvement.
            Apply these changes to create a new, more effective thumbnail.

            Suggestions to apply:
            ${suggestions.map(s => `- ${s}`).join('\n')}

            Generate a new image that incorporates these improvements. The new image should maintain the core subject but be visually enhanced according to the suggestions.
        `;

        const textPart = { text: promptText };

        const response = await ai!.models.generateContent({
            model: 'gemini-2.5-flash-image-preview',
            contents: { parts: [imagePart, textPart] },
            config: {
                responseModalities: [Modality.IMAGE, Modality.TEXT],
            },
        });

        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                return part.inlineData.data; // This is the base64 string of the new image
            }
        }
        
        throw new Error("The AI model did not return an improved image. This might be due to safety filters or a temporary issue.");
    });
};

export const generateCommentAnalysis = async (videoTitle: string, comments: { author: string; text: string }[]): Promise<CommentAnalysis> => {
    if (comments.length === 0) throw new Error("No comments to analyze.");

    return handleGeminiRequest(async () => {
        const commentsText = comments.map(c => `Comment from ${c.author}: "${c.text}"`).join('\n');

        const prompt = `
            You are a YouTube community manager and data analyst. Your task is to analyze the comments for a video titled "${videoTitle}".
            Based on the provided list of comments, generate a structured analysis in JSON format.

            **Analysis Requirements:**
            1.  **Sentiment Analysis:** Categorize the overall sentiment. Provide the percentage distribution for 'positive', 'negative', and 'neutral' comments. The percentages must add up to 100.
            2.  **Top Themes:** Identify the top 3-5 recurring themes or topics of discussion. For each theme, provide the theme name, the estimated percentage of comments that mention it, and a representative (but anonymous) user comment that exemplifies the theme.
            3.  **Common Questions:** Extract a list of the most common questions asked by viewers in the comments. List them as strings.
            4.  **Summary:** Provide a concise, 1-2 sentence executive summary of the overall audience reaction and the key points of discussion in the comment section.

            **Comment Data:**
            ---
            ${commentsText}
            ---
        `;

        const response = await ai!.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        sentiment: {
                            type: Type.OBJECT,
                            properties: {
                                positive: { type: Type.NUMBER },
                                negative: { type: Type.NUMBER },
                                neutral: { type: Type.NUMBER }
                            },
                            required: ["positive", "negative", "neutral"]
                        },
                        topThemes: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    theme: { type: Type.STRING },
                                    percentage: { type: Type.NUMBER },
                                    quote: { type: Type.STRING }
                                },
                                required: ["theme", "percentage", "quote"]
                            }
                        },
                        commonQuestions: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING }
                        },
                        summary: { type: Type.STRING }
                    },
                    required: ["sentiment", "topThemes", "commonQuestions", "summary"]
                }
            }
        });
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as CommentAnalysis;
    });
};
