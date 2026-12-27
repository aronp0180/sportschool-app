// Gegevens van het Firebase-project. Deze zijn niet geheim: de beveiligingsregels beschermen de gegevens.
// Zolang dit leeg is, werkt de app zonder accounts en groepen.
// googleId is de Web client ID voor inloggen met Google. Is die leeg, dan is er alleen e-mail en wachtwoord.
const FIREBASE = { apiKey: 'AIzaSyBh65XW80jaYWlVVIea3OKcCjjMIt8qqVs', projectId: 'gym-app-6424d', googleId: '503787775673-j856veepffjsshkn3dtlj59g3a5a53ov.apps.googleusercontent.com' };

// Het adres van de tussenstap voor de AI-chat. Zolang dit leeg is, zie je de chat niet in de app.
// Zet hetzelfde adres ook bij connect-src in index.html, anders houdt de browser het tegen.
const AI_ADRES = 'https://trainclub-ai.aronpaijens.workers.dev/';
