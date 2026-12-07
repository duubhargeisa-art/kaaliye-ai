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
        name: "Xarunta Caafimaadka & Isbitaalka Casriga",
        sector: "Caafimaad",
        phone: "252634419901",
        status: "active",
        used: 0,
        limit: 4000,
        knowledge: "Isbitaalku wuxuu furan yahay 24/7. Baadhitaanka guud waa $15, Raajada waa $25, Dhakhtarka Ilkaha waa $20.",
        products: [
            { id: 101, name: "Ballan Dhakhtarka Guud (Consultation)", price: 15, stock: 12, image: "https://unsplash.com" },
            { id: 102, name: "Baadhitaanka Ilkaha & Nadiifinta", price: 20, stock: 6, image: "https://unsplash.com" },
            { id: 103, name: "Qalliinka Indhaha (Maanta wuu buuxaa)", price: 150, stock: 0, image: "https://unsplash.com" }
        ]
    },
    {
        id: 2,
        name: "Shirkadda Safarrada & Duulimaadyada",
        sector: "Travel",
        phone: "252634419902",
        status: "active",
        used: 0,
        limit: 4000,
        knowledge: "Waxaan jarnaynaa tigidhada caalamiga ah, dal-ku-galka (Visa), iyo dalxiiska. Shaqadu waa 7:00 AM - 9:00 PM.",
        products: [
            { id: 201, name: "Tigidh Duulimaad (Dubai / Istanbul)", price: 380, stock: 9, image: "https://unsplash.com" },
            { id: 202, name: "Dal-ku-gal (UAE Tourist Visa 30 Days)", price: 110, stock: 15, image: "https://unsplash.com" },
            { id: 203, name: "Xirmada Xajka (Way buuxsantay)", price: 3500, stock: 0, image: "https://unsplash.com" }
        ]
    },
    {
        id: 3,
        name: "Xarunta Dharka & Fashion-ka Casriga",
        sector: "Dhar",
        phone: "252634419903",
        status: "active",
        used: 0,
        limit: 4000,
        knowledge: "Waxaan haynaa dhar tayo sare leh oo ragga, dumarka iyo carruurta ah. Delivery-gu waa degdeg.",
        products: [
            { id: 301, name: "Suudh Casri ah (Slim Fit Suit)", price: 85, stock: 5, image: "https://unsplash.com" },
            { id: 302, name: "Kabo Sport Nike Air", price: 35, stock: 4, image: "https://unsplash.com" },
            { id: 303, name: "Saacad Rolex (Way naga go'day)", price: 60, stock: 0, image: "https://unsplash.com" }
        ]
    },
    {
        id: 4,
        name: "Hoteelka & Maqaayadda Casriga",
        sector: "Hotel",
        phone: "252634419904",
        status: "active",
        used: 0,
        limit: 4000,
        knowledge: "Qolal VIP ah, hoolalka shirarka, iyo cuntooyin macaan 24/7.",
        products: [
            { id: 401, name: "Qol VIP ah (Habeenkii + Quraac)", price: 45, stock: 7, image: "https://unsplash.com" },
            { id: 402, name: "Hoolka Shirarka & Xafladaha", price: 200, stock: 2, image: "https://unsplash.com" }
        ]
    }
];

async function generateSmartReply(msg, client) {
    const products = client.products || [];
    const msgLower = msg.toLowerCase();
    for (let p of products) {
        if (p.name.toLowerCase().split(' ').slice(0, 2).some(w => w.length > 2 && msgLower.includes(w))) {
            if (p.stock <= 0) return { reply: `Walaal *${p.name}* hadda waa buuxaa ama wuu naga go'ay. Waxaan kuu haynaa adeegyo kale oo diyaar ah!`, image: null };
            if (msgLower.includes('dalbo') || msgLower.includes('qabo') || msgLower.includes('ii jar') || msgLower.includes('ballan')) {
                p.stock -= 1;
                return { reply: `✓ Waa lagu xaqiijiyay: *${p.name}* ($${p.price})! Boosaska/Tirada hartay: ${p.stock}.`, image: p.image };
            }
            return { reply: `Wcs walaal! Haa, *${p.name}* wuu diyaar yahay ($${p.price} — ${p.stock} boos/xabbo ayaa bannaan). Ma kuu xaqiijiyaa?`, image: p.image };
        }
    }
    if (openai) {
        try {
            const res = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [{ role: "system", content: `Waxaad tahay Kaaliye AI ee ${client.name}. ${client.knowledge}` }, { role: "user", content: msg }]
            });
            return { reply: res.choices[0].message.content, image: null };
        } catch (e) {}
    }
    return { reply: `Wcs walaal! Soo dhowow *${client.name}*. ${client.knowledge}`, image: null };
}

app.get('/', (req, res) => {
    const p = path.join(__dirname, 'public', 'index.html');
    res.sendFile(fs.existsSync(p) ? p : path.join(__dirname, 'index.html'));
});

app.post('/api/demo-chat', async (req, res) => {
    const c = clientsDb.find(x => x.id === Number(req.body.client_id || 1)) || clientsDb[0];
    res.json(await generateSmartReply(req.body.message || '', c));
});

app.get('/api/client/:id', (req, res) => res.json({ client: clientsDb.find(x => x.id === Number(req.params.id)) || clientsDb[0] }));
app.post('/api/client/:id/products', (req, res) => {
    const c = clientsDb.find(x => x.id === Number(req.params.id)) || clientsDb[0];
    const prod = { id: Date.now(), name: req.body.name, price: Number(req.body.price || 0), stock: Number(req.body.stock || 1), image: req.body.image || "https://unsplash.com" };
    c.products.unshift(prod);
    res.json({ success: true, product: prod });
});

app.get('/webhook', (req, res) => (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) ? res.status(200).send(req.query['hub.challenge']) : res.sendStatus(403));

app.post('/webhook', async (req, res) => {
    try {
        const msgObj = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
        if (msgObj && msgObj.type === 'text' && WHATSAPP_TOKEN && PHONE_NUMBER_ID) {
            const c = clientsDb[0];
            c.used += 1;
            const aiRes = await generateSmartReply(msgObj.text.body, c);
            const url = `https://facebook.com{PHONE_NUMBER_ID}/messages`;
            const headers = { Authorization: `Bearer ${WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' };
            const payload = aiRes.image ? { messaging_product: 'whatsapp', to: msgObj.from, type: 'image', image: { link: aiRes.image, caption: aiRes.reply } } : { messaging_product: 'whatsapp', to: msgObj.from, text: { body: aiRes.reply } };
            await axios.post(url, payload, { headers });
        }
    } catch (e) {}
    res.sendStatus(200);
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, '0.0.0.0', () => console.log(`Kaaliye AI Live on ${PORT}`));
