// bot.js - Bot Telegram pour Flex VTC (REDIRECTION DIRECTE)
const TelegramBot = require('node-telegram-bot-api');
require('dotenv').config();

// =============================================
// CONFIGURATION
// =============================================

// Token Telegram
const token = process.env.TELEGRAM_TOKEN || '8536437363:AAH8z1I5jMI5mSYtDCMDkRMTFX-6Y15fQmQ';

// URL de votre site Flex Netlify
const SITE_URL = 'https://flex-bke.netlify.app';

// Création du bot
const bot = new TelegramBot(token, { polling: true });

console.log('✅ Bot démarré avec succès!');
console.log('📱 Redirection directe vers ChauffeursDisponibles');

// =============================================
// BASE DE DONNÉES DES LIEUX
// =============================================

const lieuxValides = [
    // ÉDUCATION
    { id: 'edu1', nom: "Université Alassane Ouattara - Campus 1", categorie: "Éducation" },
    { id: 'edu2', nom: "Université Alassane Ouattara - Campus 2", categorie: "Éducation" },
    { id: 'edu3', nom: "Lycée Classique", categorie: "Éducation" },
    
    // MARCHÉS & COMMERCES
    { id: 'mar1', nom: "Grand Marché de Bouaké", categorie: "Marché" },
    { id: 'mar2', nom: "Supermarché Score", categorie: "Supermarché" },
    { id: 'mar3', nom: "Supermarché Prosuma", categorie: "Supermarché" },
    
    // SANTÉ
    { id: 'san1', nom: "Hôpital Mère-Enfant", categorie: "Santé" },
    { id: 'san2', nom: "Pharmacie du Centre", categorie: "Pharmacie" },
    { id: 'san3', nom: "Centre de Santé", categorie: "Santé" },
    
    // TRANSPORTS
    { id: 'tra1', nom: "Gare Routière", categorie: "Transport" },
    { id: 'tra2', nom: "Station Shell", categorie: "Station" },
    
    // ADMINISTRATION
    { id: 'adm1', nom: "Mairie de Bouaké", categorie: "Administration" },
    { id: 'adm2', nom: "Préfecture", categorie: "Administration" },
    
    // RESTAURANTS & HÔTELS
    { id: 'res1', nom: "Restaurant Le Bon Goût", categorie: "Restaurant" },
    { id: 'res2', nom: "Hôtel de la Paix", categorie: "Hôtel" },
    
    // BANQUES
    { id: 'ban1', nom: "Banque BICICI", categorie: "Banque" },
    { id: 'ban2', nom: "Banque Atlantique", categorie: "Banque" },
    
    // LIEUX PUBLICS
    { id: 'pub1', nom: "Stade de la Paix", categorie: "Sport" },
    { id: 'pub2', nom: "Mosquée Centrale", categorie: "Lieu de culte" },
    { id: 'pub3', nom: "Église Catholique", categorie: "Lieu de culte" },
    { id: 'pub4', nom: "Centre Culturel Jacques Aka", categorie: "Culture" }
];

// =============================================
// STOCKAGE DES SESSIONS
// =============================================

const sessions = {};

// Nettoie les vieilles sessions
setInterval(() => {
    const now = Date.now();
    for (const [chatId, session] of Object.entries(sessions)) {
        if (session.timestamp && (now - session.timestamp) > 30 * 60 * 1000) {
            delete sessions[chatId];
        }
    }
}, 60 * 60 * 1000);

// =============================================
// FONCTIONS UTILITAIRES
// =============================================

function trouverLieuParId(id) {
    return lieuxValides.find(lieu => lieu.id === id);
}

// =============================================
// COMMANDE /start
// =============================================

bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    const prenom = msg.from.first_name || 'Utilisateur';
    
    bot.sendMessage(chatId, 
        `🚖 *Bienvenue ${prenom} sur Flex Bot!*\n\n` +
        `Commandez un VTC en 3 étapes :\n\n` +
        `1️⃣ /commander\n` +
        `2️⃣ Partager ma position\n` +
        `3️⃣ Choisir ma destination`,
        { 
            parse_mode: 'Markdown',
            reply_markup: { remove_keyboard: true }
        }
    );
});

// =============================================
// COMMANDE /commander
// =============================================

bot.onText(/\/commander/, (msg) => {
    const chatId = msg.chat.id;
    
    bot.sendMessage(chatId, 
        `📍 *Étape 1/2*\n\nPartagez votre position :`,
        {
            parse_mode: 'Markdown',
            reply_markup: {
                keyboard: [
                    [{ text: "📍 Partager ma position", request_location: true }]
                ],
                resize_keyboard: true,
                one_time_keyboard: true
            }
        }
    );
    
    sessions[chatId] = { 
        step: 'waiting_location',
        timestamp: Date.now()
    };
});

// =============================================
// RÉCEPTION DE LA LOCALISATION
// =============================================

bot.on('location', (msg) => {
    const chatId = msg.chat.id;
    const session = sessions[chatId];
    
    if (!session || session.step !== 'waiting_location') {
        return bot.sendMessage(chatId, "Utilisez /commander pour commencer.");
    }
    
    const { latitude, longitude } = msg.location;
    
    // Sauvegarder la position
    sessions[chatId] = {
        step: 'waiting_destination',
        lat: latitude,
        lng: longitude,
        timestamp: Date.now()
    };
    
    // Afficher tous les lieux (2 par ligne)
    const buttons = [];
    for (let i = 0; i < lieuxValides.length; i += 2) {
        const row = [];
        row.push({ 
            text: lieuxValides[i].nom.substring(0, 25), 
            callback_data: `lieu_${lieuxValides[i].id}` 
        });
        
        if (i + 1 < lieuxValides.length) {
            row.push({ 
                text: lieuxValides[i + 1].nom.substring(0, 25), 
                callback_data: `lieu_${lieuxValides[i + 1].id}` 
            });
        }
        buttons.push(row);
    }
    
    bot.sendMessage(chatId,
        `✅ *Position enregistrée!*\n\n📍 *Choisissez votre destination :*`,
        {
            parse_mode: 'Markdown',
            reply_markup: {
                inline_keyboard: buttons
            }
        }
    );
});

// =============================================
// GESTION DES BOUTONS - REDIRECTION DIRECTE
// =============================================

bot.on('callback_query', async (callbackQuery) => {
    const chatId = callbackQuery.message.chat.id;
    const messageId = callbackQuery.message.message_id;
    const data = callbackQuery.data;
    
    bot.answerCallbackQuery(callbackQuery.id);
    
    const session = sessions[chatId];
    
    if (!session) {
        return bot.sendMessage(chatId, "Veuillez recommencer avec /commander");
    }
    
    // =========================================
    // SÉLECTION D'UN LIEU - REDIRECTION DIRECTE
    // =========================================
    if (data.startsWith('lieu_')) {
        const lieuId = data.substring(5);
        const lieu = trouverLieuParId(lieuId);
        
        if (!lieu) {
            return bot.sendMessage(chatId, "Erreur: lieu non trouvé");
        }
        
        // Générer un ID de course
        const courseId = 'FLEX_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
        
        session.destination = lieu.nom;
        session.courseId = courseId;
        session.step = 'completed';
        
        console.log(`✅ Destination: ${lieu.nom}`);
        
        // URL DIRECTE vers ChauffeursDisponibles (SANS passer par FlexCarte)
        const redirectUrl = `${SITE_URL}/ChauffeursDisponibles.html?` +
            `courseId=${courseId}` +
            `&destination=${encodeURIComponent(lieu.nom)}` +
            `&lat=${session.lat}` +
            `&lng=${session.lng}` +
            `&telegram=true`;
        
        // Supprimer les boutons du message précédent
        bot.editMessageReplyMarkup(
            { inline_keyboard: [] },
            { chat_id: chatId, message_id: messageId }
        ).catch(() => {});
        
        // Message de confirmation avec bouton direct
        bot.sendMessage(chatId,
            `✅ *Destination choisie :* ${lieu.nom}\n\n` +
            `👉 Cliquez pour voir les chauffeurs disponibles :`,
            {
                parse_mode: 'Markdown',
                reply_markup: {
                    inline_keyboard: [
                        [{ 
                            text: "🚗 VOIR LES CHAUFFEURS", 
                            url: redirectUrl 
                        }]
                    ]
                }
            }
        );
        
        // Nettoyer la session après 10 minutes
        setTimeout(() => {
            delete sessions[chatId];
        }, 10 * 60 * 1000);
    }
});

// =============================================
// COMMANDE /aide
// =============================================

bot.onText(/\/aide/, (msg) => {
    const chatId = msg.chat.id;
    
    bot.sendMessage(chatId,
        `📚 *Aide*\n\n` +
        `/commander - Commander une course\n` +
        `/start - Accueil\n` +
        `/contact - Support`,
        { parse_mode: 'Markdown' }
    );
});

// =============================================
// COMMANDE /contact
// =============================================

bot.onText(/\/contact/, (msg) => {
    const chatId = msg.chat.id;
    
    bot.sendMessage(chatId,
        `📞 *Support*\n\n` +
        `📱 WhatsApp: https://wa.me/2250555084758\n` +
        `🌐 Site: ${SITE_URL}`,
        {
            parse_mode: 'Markdown',
            reply_markup: {
                inline_keyboard: [
                    [{ text: "📱 WhatsApp", url: "https://wa.me/2250555084758" }]
                ]
            }
        }
    );
});

// =============================================
// GESTION DES MESSAGES TEXTE
// =============================================

bot.on('text', (msg) => {
    const chatId = msg.chat.id;
    const texte = msg.text.trim();
    
    if (texte.startsWith('/')) return;
    
    bot.sendMessage(chatId,
        "Utilisez /commander pour réserver une course."
    );
});

// =============================================
// GESTION DES ERREURS
// =============================================

bot.on('polling_error', (error) => {
    if (!error.message.includes('403')) {
        console.error('❌ Erreur:', error.message);
    }
});

process.on('SIGINT', () => {
    console.log('\n👋 Arrêt du bot...');
    bot.stopPolling();
    process.exit(0);
});

// =============================================
// DÉMARRAGE
// =============================================

console.log('🤖 Bot en écoute...');
console.log('📍 Redirection directe vers ChauffeursDisponibles');
