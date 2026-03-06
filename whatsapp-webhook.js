// whatsapp-webhook.js - Serveur pour WhatsApp Business API
const express = require('express');
const axios = require('axios');
const bodyParser = require('body-parser');

const app = express();
app.use(bodyParser.json());

// =============================================
// CONFIGURATION AVEC TES VRAIES DONNÉES
// =============================================

const SITE_URL = 'https://flex-bke.netlify.app';
const VERIFY_TOKEN = 'FLEX_VTC_SECRET_2024'; // Tu peux le changer
const WHATSAPP_TOKEN = 'EAAXmHEYIiz8BQ3gZBZCPaPu1cJ7OOz4Co4FTlDpPTjZBr6U3uoiz6My24uvHOkfH4bIMZBoHWAOYGmiPfrsXOgqZAk3B7CvyBVH1ZA2u81QbFedl7kIoAKo8g72oosRgYsALQUbIxXHIZBee6ZAUguWgrIXTKi8yN52KUjlDbI8suX3mmH7iLM7rYswDF2IdlrWEVoQcPpZBJf50ZBlcBVWKlx2iOMxffbyVJJ9QhaF80upuU2pzUBZAKs7Mhz6OKRmX5Ma0WN55hQm5ORpWVrVa6vVZB8YM';
const PHONE_NUMBER_ID = '1013327225199133';

// Base de données des lieux (simplifiée pour WhatsApp)
const lieuxValides = [
    { id: 'edu1', nom: "Université Alassane Ouattara", categorie: "Éducation" },
    { id: 'edu2', nom: "Lycée Classique", categorie: "Éducation" },
    { id: 'mar1', nom: "Grand Marché de Bouaké", categorie: "Marché" },
    { id: 'san1', nom: "Hôpital Mère-Enfant", categorie: "Santé" },
    { id: 'tra1', nom: "Gare Routière", categorie: "Transport" },
    { id: 'pub1', nom: "Stade de la Paix", categorie: "Sport" },
    { id: 'pub4', nom: "Centre Culturel Jacques Aka", categorie: "Culture" }
];

// Sessions utilisateurs
const sessions = {};

// =============================================
// WEBHOOK - VÉRIFICATION (GET)
// =============================================

app.get('/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
        console.log('✅ Webhook vérifié avec succès!');
        res.status(200).send(challenge);
    } else {
        res.sendStatus(403);
    }
});

// =============================================
// FONCTION POUR ENVOYER DES MESSAGES
// =============================================

async function sendWhatsAppMessage(to, text) {
    try {
        const response = await axios.post(
            `https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/messages`,
            {
                messaging_product: "whatsapp",
                to: to,
                text: { body: text }
            },
            {
                headers: {
                    'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
                    'Content-Type': 'application/json'
                }
            }
        );
        console.log(`✅ Message envoyé à ${to}`);
        return response.data;
    } catch (error) {
        console.error('❌ Erreur envoi:', error.response?.data || error.message);
    }
}

// =============================================
// WEBHOOK - RÉCEPTION DES MESSAGES (POST)
// =============================================

app.post('/webhook', async (req, res) => {
    const body = req.body;

    // Vérifier que c'est bien un message
    if (body.object) {
        if (body.entry && 
            body.entry[0] && 
            body.entry[0].changes && 
            body.entry[0].changes[0] && 
            body.entry[0].changes[0].value && 
            body.entry[0].changes[0].value.messages) {
            
            const message = body.entry[0].changes[0].value.messages[0];
            const phoneNumber = message.from;
            const text = message.text?.body?.toLowerCase() || '';

            console.log(`📩 Message de ${phoneNumber}: ${text}`);

            // Traiter le message
            await handleMessage(phoneNumber, text);

            res.sendStatus(200);
        } else {
            res.sendStatus(200);
        }
    } else {
        res.sendStatus(404);
    }
});

// =============================================
// GESTION DES MESSAGES
// =============================================

async function handleMessage(phoneNumber, text) {
    let session = sessions[phoneNumber] || { step: 'idle' };

    // Commande start / bonjour
    if (text === 'start' || text === 'bonjour' || text === 'bonjour' || text === 'hello') {
        await sendWhatsAppMessage(phoneNumber,
            `🚖 *FLEX VTC - WhatsApp*\n\n` +
            `Bienvenue sur le service de VTC à Bouaké !\n\n` +
            `*Commandes :*\n` +
            `👉 *commander* - Réserver une course\n` +
            `👉 *aide* - Obtenir de l'aide`
        );
        return;
    }

    // Commande aide
    if (text === 'aide' || text === 'help') {
        await sendWhatsAppMessage(phoneNumber,
            `📚 *Aide*\n\n` +
            `1. Tapez *commander*\n` +
            `2. Choisissez votre destination\n` +
            `3. Cliquez sur le lien reçu\n\n` +
            `Support: https://wa.me/2250555084758`
        );
        return;
    }

    // Commande commander
    if (text === 'commander') {
        sessions[phoneNumber] = { step: 'waiting_destination' };
        
        let lieuxMessage = `📍 *Choisissez votre destination :*\n\n`;
        lieuxValides.forEach((lieu, index) => {
            lieuxMessage += `${index + 1}. ${lieu.nom}\n`;
        });
        lieuxMessage += `\n_Répondez avec le numéro (1-${lieuxValides.length})_`;

        await sendWhatsAppMessage(phoneNumber, lieuxMessage);
        return;
    }

    // Traitement du choix de destination
    if (session.step === 'waiting_destination') {
        const numero = parseInt(text);
        
        if (isNaN(numero) || numero < 1 || numero > lieuxValides.length) {
            await sendWhatsAppMessage(phoneNumber,
                `❌ Numéro invalide. Choisissez entre 1 et ${lieuxValides.length}`
            );
            return;
        }

        const lieu = lieuxValides[numero - 1];
        
        // Générer un ID de course
        const courseId = 'FLEX_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
        
        // URL vers ChauffeursDisponibles
        const redirectUrl = `${SITE_URL}/ChauffeursDisponibles.html?` +
            `courseId=${courseId}` +
            `&destination=${encodeURIComponent(lieu.nom)}` +
            `&whatsapp=true`;

        await sendWhatsAppMessage(phoneNumber,
            `✅ *Destination choisie :* ${lieu.nom}\n\n` +
            `👉 Cliquez pour voir les chauffeurs disponibles :\n` +
            `${redirectUrl}\n\n` +
            `_Le lien s'ouvrira dans votre navigateur_`
        );

        // Nettoyer la session
        delete sessions[phoneNumber];
        return;
    }

    // Message par défaut
    await sendWhatsAppMessage(phoneNumber,
        `Utilisez *commander* pour réserver une course.\n` +
        `Ou *aide* pour plus d'informations.`
    );
}

// =============================================
// PAGE D'ACCUEIL POUR TESTER
// =============================================

app.get('/', (req, res) => {
    res.send(`
        <h1>🤖 Bot WhatsApp Flex VTC</h1>
        <p>✅ Serveur actif</p>
        <p>📱 Phone ID: ${PHONE_NUMBER_ID}</p>
        <p>🌐 Webhook: /webhook</p>
    `);
});

// =============================================
// DÉMARRAGE DU SERVEUR
// =============================================

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`✅ Serveur WhatsApp démarré sur le port ${PORT}`);
    console.log(`📱 Phone Number ID: ${PHONE_NUMBER_ID}`);
    console.log(`🌐 Webhook URL: https://ton-app-render.onrender.com/webhook`);
    console.log(`🔗 Site cible: ${SITE_URL}`);
});

