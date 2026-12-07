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

let clientsDb = [{
    id: 1,
    name: "Maktabadda & Dukaanka Casriga Burco",
    sector: "Maktabad & Dukaan",
    phone: "252634419900",
    plan: "Pro",
    price: 50,
    used: 0,
    limit: 4000,
    expiry: "2027-01-10",
    status: "active",
    knowledge: "Goobta: Badhtamaha Burco. Saacadaha: 8:00 AM - 10:00 PM. Delivery gudaha Burco waa $1.",
    products: [
        { id: 101, name: "Buugga Aabbe Hodan ah (Af-Soomaali)", price: 12, stock: 8, image: "https://unsplash.com", desc: "Nuqulka rasmiga ah." },
        { id: 102, name: "Kabo Sport Nike Air (Cabbirka 42)", price: 35, stock: 3, image: "https://unsplash.com", desc: "Kabo tayo sare leh." },
        { id: 103, name: "Makeup Set Dumarka (Huda Beauty)", price: 25, stock: 0, image: "https://unsplash.com", desc: "Way naga go'day." }
    ]
}];

async function generateSmartReply(msg, client) {
    const products = client.products || [];
    const msgLower = msg.toLowerCase();
    for (let p of products) {
        if (p.name.toLowerCase().split(' ').slice(0, 2).some(w => msgLower.includes(w))) {
            if (p.stock <= 0) return { reply: `Walaal *${p.name}* hadda wuu naga go'ay (Out of Stock).`, image: null };
            if (msgLower.includes('dalbo') || msgLower.includes('ii soo dir')) {
                p.stock -= 1;
                return { reply: `✓ Dalabkaaga *${p.name}* ($${p.price}) waa la diiwaangeliyay! Waxaa haray ${p.stock} xabbo.`, image: p.image };
            }
            return { reply: `Wcs walaal! Haa, *${p.name}* wuu yaallaa ($${p.price} — ${p.stock} xabbo ayaa hartay). Ma kuu soo diraa?`, image: p.image };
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
app.post('/api/client/:id/knowledge', (req, res) => { const c = clientsDb.find(x => x.id === Number(req.params.id)); if (c) c.knowledge = req.body.knowledge; res.json({ success: true }); });
app.post('/api/client/:id/products', (req, res) => {
    const c = clientsDb.find(x => x.id === Number(req.params.id));
    if (!c) return res.status(404).json({ error: "Lama helin" });
    const prod = { id: Date.now(), name: req.body.name, price: Number(req.body.price || 0), stock: Number(req.body.stock || 1), image: req.body.image || "https://unsplash.com", desc: req.body.desc || "" };
    c.products.unshift(prod);
    res.json({ success: true, product: prod });
});

app.get('/api/admin/clients', (req, res) => res.json(clientsDb));
app.post('/api/admin/clients', (req, res) => {
    const d = new Date(); d.setDate(d.getDate() + 30);
    clientsDb.unshift({ id: Date.now(), name: req.body.name, sector: req.body.sector || "Ganacsi", phone: req.body.phone, plan: req.body.plan || "Pro", price: Number(req.body.price || 50), used: 0, limit: 4000, expiry: d.toISOString().split('T')[0], status: "active", knowledge: `Soo dhowow ${req.body.name}`, products: [] });
    res.json({ success: true });
});
app.post('/api/admin/clients/:id/:action', (req, res) => {
    const c = clientsDb.find(x => x.id === Number(req.params.id));
    if (c && req.params.action === 'suspend') c.status = 'suspended';
    if (c && req.params.action === 'renew') { const d = new Date(); d.setDate(d.getDate() + 30); c.status = 'active'; c.expiry = d.toISOString().split('T')[0]; }
    res.json({ success: true });
});

app.get('/webhook', (req, res) => (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) ? res.status(200).send(req.query['hub.challenge']) : res.sendStatus(403));

app.post('/webhook', async (req, res) => {
    try {
        const msgObj = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
        if (msgObj && msgObj.type === 'text' && WHATSAPP_TOKEN && PHONE_NUMBER_ID) {
            const c = clientsDb[0];
            if (c.status === 'active') {
                c.used += 1;
                const aiRes = await generateSmartReply(msgObj.text.body, c);
                const url = `https://facebook.com{PHONE_NUMBER_ID}/messages`;
                const headers = { Authorization: `Bearer ${WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' };
                const payload = aiRes.image ? { messaging_product: 'whatsapp', to: msgObj.from, type: 'image', image: { link: aiRes.image, caption: aiRes.reply } } : { messaging_product: 'whatsapp', to: msgObj.from, text: { body: aiRes.reply } };
                await axios.post(url, payload, { headers });
            }
        }
    } catch (e) {}
    res.sendStatus(200);
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, '0.0.0.0', () => console.log(`Kaaliye AI Live on ${PORT}`));
