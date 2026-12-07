const express = require('express');
const axios = require('axios');
const path = require('path');
const fs = require('fs');
const { OpenAI } = require('openai');

const app = express();
app.use(express.json());
app.use(express.static('public'));

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN || "";
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID || "";
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "kaaliye_secret_2026";

const openai = OPENAI_API_KEY ? new OpenAI({ apiKey: OPENAI_API_KEY }) : null;

let clientsDb = [
    {
        id: 1,
        name: "Maktabadda & Dukaanka Casriga Burco",
        sector: "Maktabad & Dukaan",
        phone: "252634419900",
        ownerPhone: "252634509864",
        plan: "Pro",
        price: 50,
        used: 0,
        limit: 4000,
        expiry: "2027-01-10",
        status: "active",
        knowledge: "Goobta: Badhtamaha Burco. Saacadaha: 8:00 AM - 10:00 PM. Delivery gudaha Burco waa $1.",
        products: [
            {
                id: 101,
                name: "Buugga Aabbe Hodan ah (Af-Soomaali)",
                price: 12.0,
                stock: 8,
                image: "https://unsplash.com",
                desc: "Nuqulka rasmiga ah ee Af-Soomaaliga loo turjumay."
            },
            {
                id: 102,
                name: "Kabo Sport Nike Air (Cabbirka 42)",
                price: 35.0,
                stock: 3,
                image: "https://unsplash.com",
                desc: "Kabo tayo sare leh oo midab casaan iyo madow ah."
            },
            {
                id: 103,
                name: "Makeup Set Dumarka (Huda Beauty)",
                price: 25.0,
                stock: 0,
                image: "https://unsplash.com",
                desc: "Way naga go'day hadda (Out of Stock)."
            }
        ]
    }
];

async function generateSmartReply(userMessage, clientObj) {
    const products = clientObj.products || [];
    const available = products.filter(p => p.stock > 0);
    const outOfStock = products.filter(p => p.stock <= 0);

    if (!openai) {
        const msgLower = userMessage.toLowerCase();
        for (let p of outOfStock) {
            if (p.name.toLowerCase().split(' ').slice(0, 2).some(w => msgLower.includes(w))) {
                return {
                    reply: `Walaal *${p.name}* hadda wuu naga go'ay (Out of Stock), ha isku soo dhibin inaad soo baxdo. Waxaan kuu haynaa alaabo kale oo bakhaarka yaalla!`,
                    image: null
                };
            }
        }
        for (let p of available) {
            if (p.name.toLowerCase().split(' ').slice(0, 2).some(w => msgLower.includes(w))) {
                if (msgLower.includes('dalbo') || msgLower.includes('dalbanayaa') || msgLower.includes('ii soo dir')) {
                    p.stock -= 1;
                    return {
                        reply: `✓ Dalabkaaga *${p.name}* ($${p.price}) waa la diiwaangeliyay! Waxaa bakhaarka ku haray ${p.stock} xabbo.`,
                        image: p.image
                    };
                }
                return {
                    reply: `Wcs walaal! Haa, *${p.name}* wuu yaallaa bakhaarka. Qiimihiisu waa *$${p.price}* (${p.stock} xabbo ayaa hartay). Ma kuu soo diraa?`,
                    image: p.image
                };
            }
        }
        return {
            reply: `Wcs walaal! Soo dhowow *${clientObj.name}*. ${clientObj.knowledge} Weydii alaabta aad rabto si aan kuugu diro sawirkeeda!`,
            image: null
        };
    }

    const catalogText = "ALAABTA TAALLA:\n" + available.map(p => `- ID:${p.id} | ${p.name} | $${p.price} | Tirada:${p.stock}`).join('\n') +
                        "\nALAABTA GO'DAY:\n" + outOfStock.map(p => `- ${p.name}`).join('\n');

    try {
        const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            response_format: { type: "json_object" },
            messages: [
                {
                    role: "system",
                    content: `Waxaad tahay Kaaliye AI ee ${clientObj.name}. Ku jawaab Af-Soomaali qurux badan. ${clientObj.knowledge}\n${catalogText}\nKu soo celi JSON: {"reply_text": "...", "product_id": null ama ID, "action": "inquiry" ama "order"}`
                },
                { role: "user", content: userMessage }
            ]
        });
        const res = JSON.parse(response.choices.message.content);
        let replyText = res.reply_text || "Waan ku caawinayaa walaal.";
        const selected = res.product_id ? products.find(p => p.id === Number(res.product_id)) : null;

        if (selected && res.action === "order" && selected.stock > 0) {
            selected.stock -= 1;
        }
        return { reply: replyText, image: selected ? selected.image : null };
    } catch (err) {
        return { reply: "Walaal wax yar ka dib mar kale soo dir fariinta.", image: null };
    }
}

app.get('/', (req, res) => {
    const publicPath = path.join(__dirname, 'public', 'index.html');
    res.sendFile(fs.existsSync(publicPath) ? publicPath : path.join(__dirname, 'index.html'));
});

app.post('/api/demo-chat', async (req, res) => {
    const c = clientsDb.find(x => x.id === Number(req.body.client_id || 1)) || clientsDb;
    const result = await generateSmartReply(req.body.message || '', c);
    res.json(result);
});

app.get('/api/client/:id', (req, res) => {
    const client = clientsDb.find(x => x.id === Number(req.params.id)) || clientsDb;
    res.json({ client });
});

app.post('/api/client/:id/knowledge', (req, res) => {
    const client = clientsDb.find(x => x.id === Number(req.params.id));
    if (client) client.knowledge = req.body.knowledge || '';
    res.json({ success: true });
});

app.post('/api/client/:id/products', (req, res) => {
    const client = clientsDb.find(x => x.id === Number(req.params.id));
    if (!client) return res.status(404).json({ error: "Lama helin" });
    const newProd = {
        id: Date.now(),
        name: req.body.name,
        price: Number(req.body.price || 0),
        stock: Number(req.body.stock || 1),
        image: req.body.image || "https://unsplash.com",
        desc: req.body.desc || "Alaab tayo sare leh."
    };
    client.products.unshift(newProd);
    res.json({ success: true, product: newProd });
});

app.get('/api/admin/clients', (req, res) => res.json(clientsDb));

app.post('/api/admin/clients', (req, res) => {
    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 30);
    const cleanPhone = (req.body.phone || "").replace(/\D/g, '');
    clientsDb.unshift({
        id: Date.now(),
        name: req.body.name,
        sector: req.body.sector || "Ganacsi",
        phone: cleanPhone,
        ownerPhone: cleanPhone,
        plan: req.body.plan || "Pro",
        price: Number(req.body.price || 50),
        used: 0,
        limit: 4000,
        expiry: nextMonth.toISOString().split('T'),
        status: "active",
        knowledge: `Magaca Shirkadda: ${req.body.name}. Soo dhowow macaamiil!`,
        products: []
    });
    res.json({ success: true });
});

app.post('/api/admin/clients/:id/:action', (req, res) => {
    const client = clientsDb.find(x => x.id === Number(req.params.id));
    if (!client) return res.status(404).json({ error: "Lama helin" });
    if (req.params.action === 'suspend') client.status = 'suspended';
    if (req.params.action === 'renew') {
        const nextMonth = new Date();
        nextMonth.setDate(nextMonth.getDate() + 30);
        client.status = 'active';
        client.expiry = nextMonth.toISOString().split('T');
    }
    res.json({ success: true });
});

app.get('/webhook', (req, res) => {
    if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) {
        return res.status(200).send(req.query['hub.challenge']);
    }
    res.sendStatus(403);
});

app.post('/webhook', async (req, res) => {
    const body = req.body;
    if (body.object === 'whatsapp_business_account') {
        try {
            const value = body.entry?.?.changes?.?.value;
            const msgObj = value?.messages?.;
            if (msgObj && msgObj.type === 'text' && WHATSAPP_TOKEN && PHONE_NUMBER_ID) {
                const senderPhone = msgObj.from;
                const userText = msgObj.text.body;
                const clientObj = clientsDb;

                const today = new Date().toISOString().split('T');
                if (clientObj.status !== 'active' || today > clientObj.expiry || clientObj.used >= clientObj.limit) {
                    clientObj.status = 'suspended';
                    return res.sendStatus(200);
                }

                clientObj.used += 1;
                const aiRes = await generateSmartReply(userText, clientObj);

                const waUrl = `https://facebook.com{PHONE_NUMBER_ID}/messages`;
                const headers = { 'Authorization': `Bearer ${WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' };

                if (aiRes.image) {
                    await axios.post(waUrl, {
                        messaging_product: 'whatsapp',
                        to: senderPhone,
                        type: 'image',
                        image: { link: aiRes.image, caption: aiRes.reply }
                    }, { headers });
                } else {
                    await axios.post(waUrl, {
                        messaging_product: 'whatsapp',
                        to: senderPhone,
                        text: { body: aiRes.reply }
                    }, { headers });
                }
            }
        } catch (err) {
            console.error("WhatsApp Webhook Error:", err.message);
        }

