// ================= CONFIGURATION =================
const CONFIG = {
    // Apni secret keys yahan rakho
    YOUR_API_KEYS: ["SPLEXXO_IMG", "TESTKEY123"], 
    
    // Upstream AI Service (Example: Pollinations.ai - Free, No Key needed)
    // Aap isko badal kar kisi aur paid API (OpenAI/Midjourney) ka URL bhi laga sakte ho future mein
    TARGET_API_BASE: "https://image.pollinations.ai/prompt/",

    CACHE_TIME: 60 * 1000, // 1 Minute Cache (Images jaldi purani ho sakti hain)
    
    BRANDING: {
        service: "Splexxo-AI-Gen",
        powered_by: "Splexxo Infrastructure",
        status: "success"
    }
};
// =================================================

// Simple In-Memory Cache
const cache = new Map();

export default async function handler(req, res) {
    // 1. CORS Headers (Standard setup)
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    // Handle Preflight
    if (req.method === "OPTIONS") {
        return res.status(200).end();
    }

    // Sirf GET allow karo (Prompt URL me aayega)
    if (req.method !== "GET") {
        return res.status(405).json({ error: "Method not allowed. Use GET." });
    }

    // 2. Parameters nikalo (prompt aur key)
    const { prompt: rawPrompt, key: rawKey } = req.query;

    // Check karo parameters hain ya nahi
    if (!rawPrompt || !rawKey) {
        return res.status(400).json({
            status: false,
            error: "Missing parameters.",
            example: "?prompt=a cyberpunk cat&key=SPLEXXO_IMG"
        });
    }

    const prompt = String(rawPrompt).trim();
    const key = String(rawKey).trim();

    // 3. API Key Check (Security)
    if (!CONFIG.YOUR_API_KEYS.includes(key)) {
        return res.status(403).json({ status: false, error: "Invalid API Key" });
    }

    // 4. Cache Check (Fast Response ke liye)
    // Prompt ko lowercase karke cache key banate hain taki "Cat" aur "cat" same mane jayein
    const cacheKeyId = prompt.toLowerCase(); 
    const now = Date.now();
    const cachedData = cache.get(cacheKeyId);

    if (cachedData && (now - cachedData.timestamp < CONFIG.CACHE_TIME)) {
        // Agar cache mein hai to wahin se de do
        res.setHeader("X-Proxy-Cache", "HIT");
        return res.status(200).json(cachedData.response);
    }

    // 5. Upstream API se Image URL banana
    try {
        // Prompt ko URL ke liye encode karna zaruri hai (spaces connection %20 ban jayenge)
        const encodedPrompt = encodeURIComponent(prompt);
        
        // Final Image URL generate karna (Pollinations me '&nologo=true' se watermark hat jata hai)
        const finalImageUrl = `${CONFIG.TARGET_API_BASE}${encodedPrompt}?nologo=true&width=1024&height=1024`;

        // *Note: Chunki ye free API directly image return kar deta hai, humein fetch karne ki zarurat nahi.*
        // *Hum bas URL construct karke apne branded JSON me lapet denge.*

        // 6. Response tayyar karna (Rebranding ke sath)
        const responseData = {
            ...CONFIG.BRANDING, // Apna brand upar lagaya
            request_prompt: prompt,
            result: {
                image_url: finalImageUrl,
                note: "Link expires in some time or can be used directly."
            }
        };

        // 7. Cache mein save karo
        cache.set(cacheKeyId, {
            timestamp: now,
            response: responseData
        });

        // 8. Final JSON Response Bhejo
        res.setHeader("X-Proxy-Cache", "MISS");
        return res.status(200).json(responseData);

    } catch (error) {
        return res.status(500).json({
            status: false,
            error: "Image Generation Error",
            details: error.message
        });
    }
}
