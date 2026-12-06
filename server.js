const express = require("express");
const path = require("path");
const fs = require("fs");
const app = express();

app.use(express.json());
app.use(express.static("public"));

// Kaydka Shirkadaha & Bakhaarka Alaabta
let clientsDb = [
  {
    id: 1,
    name: "Maktabadda & Dukaanka Casriga Burco",
    sector: "Maktabad & Dukaan",
    phone: "252634419900",
    plan: "Pro",
    price: 50,
    used: 140,
    limit: 4000,
    expiry: "2027-01-06",
    status: "active",
    knowledge:
      "Goobta: Badhtamaha Burco. Saacadaha: 8:00 AM - 10:00 PM. Delivery gudaha Burco waa $1.",
    products: [
      {
        id: 101,
        name: "Buugga Aabbe Hodan ah (Af-Soomaali)",
        price: 12.0,
        stock: 8,
        image: "https://unsplash.com",
        desc: "Nuqulka rasmiga ah ee Af-Soomaaliga loo turjumay.",
      },
      {
        id: 102,
        name: "Kabo Sport Nike Air (Cabbirka 42)",
        price: 35.0,
        stock: 3,
        image: "https://unsplash.com",
        desc: "Kabo tayo sare leh oo midab casaan iyo madow ah.",
      },
      {
        id: 103,
        name: "Makeup Set Dumarka (Huda Beauty)",
        price: 25.0,
        stock: 0,
        image: "https://unsplash.com",
        desc: "Way naga go'day hadda (Out of Stock).",
      },
    ],
  },
];

// Furidda Bogga Hore (Meel kasta oo index.html yaallo)
app.get("/", (req, res) => {
  const publicPath = path.join(__dirname, "public", "index.html");
  const rootPath = path.join(__dirname, "index.html");
  if (fs.existsSync(publicPath)) {
    res.sendFile(publicPath);
  } else {
    res.sendFile(rootPath);
  }
});

// Jawaabaha AI-ga & Auto-Stock
app.post("/api/demo-chat", (req, res) => {
  const msgLower = (req.body.message || "").toLowerCase();
  const clientObj =
    clientsDb.find((x) => x.id === Number(req.body.client_id || 1)) ||
    clientsDb[0];
  const products = clientObj.products || [];

  for (let p of products) {
    const keywords = p.name.toLowerCase().split(" ").slice(0, 2);
    if (keywords.some((w) => msgLower.includes(w))) {
      if (p.stock <= 0) {
        return res.json({
          reply: `Walaal *${p.name}* hadda wuu naga go'ay (Out of Stock), ha isku soo dhibin inaad soo baxdo. Waxaan kuu haynaa alaabo kale oo bakhaarka yaalla!`,
          image: null,
        });
      }
      if (
        msgLower.includes("dalbo") ||
        msgLower.includes("dalbanayaa") ||
        msgLower.includes("ii soo dir")
      ) {
        p.stock -= 1;
        const extra =
          p.stock === 0
            ? " (Tani waxay ahayd tii ugu dambaysay, hadda liiska waa laga saaray!)"
            : "";
        return res.json({
          reply: `✓ Dalabkaaga *${p.name}* ($${p.price}) waa la diiwaangeliyay! Waxaa bakhaarka ku haray ${p.stock} xabbo.${extra}`,
          image: p.image,
        });
      }
      return res.json({
        reply: `Wcs walaal! Haa, *${p.name}* wuu yaallaa bakhaarka. Qiimihiisu waa *$${p.price}* (${p.stock} xabbo ayaa hartay). Ma kuu soo diraa?`,
        image: p.image,
      });
    }
  }

  res.json({
    reply: `Wcs walaal! Soo dhowow *${clientObj.name}*. ${clientObj.knowledge} Weydii alaabta aad rabto si aan kuugu diro sawirkeeda!`,
    image: null,
  });
});

app.get("/api/client/:id", (req, res) => {
  const client =
    clientsDb.find((x) => x.id === Number(req.params.id)) || clientsDb[0];
  res.json({ client });
});

app.post("/api/client/:id/knowledge", (req, res) => {
  const client = clientsDb.find((x) => x.id === Number(req.params.id));
  if (client) client.knowledge = req.body.knowledge || "";
  res.json({ success: true });
});

app.post("/api/client/:id/products", (req, res) => {
  const client = clientsDb.find((x) => x.id === Number(req.params.id));
  if (!client) return res.status(404).json({ error: "Lama helin" });
  const newProd = {
    id: Date.now(),
    name: req.body.name,
    price: Number(req.body.price || 0),
    stock: Number(req.body.stock || 1),
    image: req.body.image || "https://unsplash.com",
    desc: req.body.desc || "Alaab tayo sare leh.",
  };
  client.products.unshift(newProd);
  res.json({ success: true, product: newProd });
});

app.get("/api/admin/clients", (req, res) => res.json(clientsDb));

app.post("/api/admin/clients", (req, res) => {
  const nextMonth = new Date();
  nextMonth.setDate(nextMonth.getDate() + 30);
  clientsDb.unshift({
    id: Date.now(),
    name: req.body.name,
    sector: req.body.sector || "Ganacsi",
    phone: (req.body.phone || "").replace(/\D/g, ""),
    plan: req.body.plan || "Pro",
    price: Number(req.body.price || 50),
    used: 0,
    limit: 4000,
    expiry: nextMonth.toISOString().split("T")[0],
    status: "active",
    knowledge: `Magaca Shirkadda: ${req.body.name}. Soo dhowow macaamiil!`,
    products: [],
  });
  res.json({ success: true });
});

app.post("/api/admin/clients/:id/:action", (req, res) => {
  const client = clientsDb.find((x) => x.id === Number(req.params.id));
  if (!client) return res.status(404).json({ error: "Lama helin" });
  if (req.params.action === "suspend") client.status = "suspended";
  if (req.params.action === "renew") {
    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 30);
    client.status = "active";
    client.expiry = nextMonth.toISOString().split("T")[0];
  }
  res.json({ success: true });
});

app.listen(8080, () => {
  console.log(
    "Kaaliye AI Node.js Server wuxuu ka shaqeynayaa: http://localhost:8080",
  );
});
