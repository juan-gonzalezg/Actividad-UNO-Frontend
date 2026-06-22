// =========================================================================
// CONFIGURACIÓN DE ARQUITECTURA (Modifica aquí según tu entorno)
// =========================================================================

// 1. Conexión WebSocket
// Local: 'ws://localhost:3000'
// Producción (Render): 'wss://tu-servidor-uno.onrender.com'
const SOCKET_URL = 'wss://actividad-uno-backend.onrender.com'; 

// 2. Ruta de las imágenes de las cartas (Assets)
// Si tu carpeta assets está dentro de 'back', usa: 'back/assets/'
// Si moviste la carpeta assets al lado de index.html (Recomendado), usa: 'assets/'
const ASSETS_PATH = 'assets/'; 

// =========================================================================
// INICIALIZACIÓN Y ELEMENTOS DEL DOM
// =========================================================================

const socket = new WebSocket(SOCKET_URL);

const lobbyScreen = document.getElementById('lobby-screen');
const gameScreen = document.getElementById('game-screen');
const usernameInput = document.getElementById('username-input');
const btnJoin = document.getElementById('btn-join');
const waitingRoom = document.getElementById('waiting-room');
const playersList = document.getElementById('players-list');
const playerCount = document.getElementById('player-count');

const turnIndicator = document.getElementById('turn-indicator');
const unoActions = document.getElementById('uno-actions');
const btnUno = document.getElementById('btn-uno');
const btnCorte = document.getElementById('btn-corte');
const drawDeck = document.getElementById('draw-deck');
const discardPile = document.getElementById('discard-pile');
const playerHand = document.getElementById('player-hand');

const popupModal = document.getElementById('popup-modal');
const popupTitle = document.getElementById('popup-title');
const popupMessage = document.getElementById('popup-message');
const btnResolvePopup = document.getElementById('btn-resolve-popup');

let myNickname = "";

// --- ESCUCHA DE EVENTOS DESDE EL SERVIDOR (Backend -> Cliente) ---
socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    
    switch (message.type) {
        case 'waitingRoom':
            updateWaitingRoom(message.data);
            break;
        case 'gameState':
            startGameView();
            updateBoard(message.data);
            break;
        case 'showPopup':
            displayPopup(message.data);
            break;
        case 'errorMsg':
            alert(message.data);
            break;
        case 'gameover':
            alert(`¡Juego Terminado! Ganador: ${message.data.winner}`);
            location.reload();
            break;
        default:
            console.log("Evento desconocido:", message);
    }
};

// --- FUNCIONES DE RENDERIZADO Y ACTUALIZACIÓN ---

function updateWaitingRoom(players) {
    waitingRoom.classList.remove('hidden');
    playersList.innerHTML = "";
    playerCount.innerText = players.length;
    
    players.forEach(player => {
        const li = document.createElement('li');
        li.innerText = player;
        if (player === myNickname) {
            li.innerText += " (Tú)";
            li.style.fontWeight = "bold";
        }
        playersList.appendChild(li);
    });
}

function startGameView() {
    lobbyScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');
}

function updateBoard(gameState) {
    console.log("Esto es lo que llega del servidor:", gameState);
    
    // INDICADOR DE TURNO
    if (gameState.isMyTurn) {
        turnIndicator.innerText = "¡Es tu turno!";
        turnIndicator.className = "active-turn";
        // Le añadimos una clase al mazo de robar para que brille indicando que puedes interactuar
        drawDeck.classList.add('your-turn-deck');
        // Opcional: añadimos una clase al body por si quieres cambiar el fondo sutilmente
        document.body.classList.add('my-turn-active');
    } else {
        turnIndicator.innerText = `Turno de: ${gameState.currentTurnPlayer}`;
        turnIndicator.className = "";
        // Quitamos los efectos visuales de turno activo
        drawDeck.classList.remove('your-turn-deck');
        document.body.classList.remove('my-turn-active');
    }

    // BOTONERA UNO
    if (gameState.mostrarBotoneraUno) {
        unoActions.classList.remove('hidden');
    } else {
        unoActions.classList.add('hidden');
    }

    // MESA (PILA DE DESCARTE) - CORREGIDO PARA USAR gameState.topCard
    const topCard = gameState.topCard;
    if (topCard) {
        const imgName = getCardImageName(topCard);
        const fallbackText = `${topCard.color.toUpperCase()} ${topCard.value}`;
        
        discardPile.innerHTML = `
            <img src="${ASSETS_PATH}${imgName}" 
                 alt="${fallbackText}" 
                 style="width: 100%; height: 100%; object-fit: contain;"
                 onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
            <div class="card-fallback" style="display: none; width: 100%; height: 100%; background: #ffffff; color: #000000; flex-direction: column; justify-content: center; align-items: center; border-radius: 16px; font-weight: bold; text-align: center; padding: 10px; border: 2px solid #000;">
                <span style="font-size: 12px; color: gray;">${topCard.color.toUpperCase()}</span>
                <span style="font-size: 20px;">${topCard.value}</span>
            </div>
        `;
    } else {
        discardPile.innerHTML = '<div class="empty-pile" style="color: white; text-align:center; padding-top: 40%;">Vacío</div>';
    }

    // MANO DEL JUGADOR - CORREGIDO PARA USAR gameState.hand
    playerHand.innerHTML = "";
    
    if (gameState.hand && Array.isArray(gameState.hand)) {
        gameState.hand.forEach((card, index) => {
            const cardElement = document.createElement('div');
            cardElement.className = 'card';
            
            const imgName = getCardImageName(card);
            const fallbackText = `${card.color.toUpperCase()} ${card.value}`;

            cardElement.innerHTML = `
                <img src="${ASSETS_PATH}${imgName}" 
                     alt="${fallbackText}" 
                     style="width: 100%; height: 100%; object-fit: contain;"
                     onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
                <div class="card-fallback" style="display: none; width: 100%; height: 100%; background: #ffffff; color: #000000; flex-direction: column; justify-content: center; align-items: center; border-radius: 16px; font-weight: bold; text-align: center; padding: 10px; border: 2px solid #000;">
                    <span style="font-size: 11px; color: gray;">${card.color.toUpperCase()}</span>
                    <span style="font-size: 18px;">${card.value}</span>
                </div>
            `;

            // Evento para jugar carta
            cardElement.onclick = () => {
                if (!gameState.isMyTurn) return;
                
                let chosenColor = null;
                const colorLower = card.color.toLowerCase();
                
                if (colorLower === 'wild' || colorLower === 'comodin' || colorLower === 'comodín') {
                    // Se pide el color adaptado a lo que tu backend probablemente espera (en español o inglés)
                    chosenColor = prompt("Elige un color (Rojo, Amarillo, Verde, Azul):");
                    if (!chosenColor) return;
                    chosenColor = chosenColor.trim();
                }
                
                sendAction('playCard', { index: index, chosenColor: chosenColor });
            };
            
            playerHand.appendChild(cardElement);
        });
    }
}

// --- TRADUCCIÓN Y MAPEADO DE CARTAS PARA LAS IMÁGENES ---
function getCardImageName(card) {
    if (!card || !card.color || !card.value) return 'unknown.png';

    const colorLower = card.color.toLowerCase().trim();

    // Manejo de comodines (WILD / COMODIN)
    if (colorLower === 'wild' || colorLower === 'comodin' || colorLower === 'comodín') {
        if (card.value === 'drawFour' || card.value === 'four' || card.value === '+4') {
            return 'Wild_DrawFour.png';
        }
        return 'Wild.png';
    }

    // Diccionario para traducir los colores en español del backend al inglés de tus archivos
    const colorTranslation = {
        'amarillo': 'Yellow',
        'rojo': 'Red',
        'verde': 'Green',
        'azul': 'Blue',
        'yellow': 'Yellow',
        'red': 'Red',
        'green': 'Green',
        'blue': 'Blue'
    };

    // Si encuentra el color en el diccionario lo traduce, si no, usa el valor por defecto formateado
    const colorFormatted = colorTranslation[colorLower] || (card.color.charAt(0).toUpperCase() + card.color.slice(1).toLowerCase());
    let valueFormatted = card.value;

    // Formatear acciones especiales (por si vienen con nombres distintos)
    if (valueFormatted === 'skip' || valueFormatted === 'salto') valueFormatted = 'Skip';
    if (valueFormatted === 'reverse' || valueFormatted === 'reversa') valueFormatted = 'Reverse';
    if (valueFormatted === 'drawTwo' || valueFormatted === 'masDos' || valueFormatted === '+2') valueFormatted = 'DrawTwo';
    
    // Mapeo numérico de strings a nombres de archivos
    const numberMap = {
        '0': 'Zero', '1': 'One', '2': 'Two', '3': 'Three', '4': 'Four',
        '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine'
    };
    
    if (numberMap[valueFormatted]) {
        valueFormatted = numberMap[valueFormatted];
    }

    return `${colorFormatted}_${valueFormatted}.png`;
}

function displayPopup(data) {
    popupTitle.innerText = data.title || "¡ALERTA!";
    popupMessage.innerText = data.message;
    popupModal.classList.remove('hidden');
}

// --- ACCIONES DEL JUGADOR HACIA EL SERVIDOR (Cliente -> Backend) ---

function sendAction(type, data = null) {
    if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type, data }));
    }
}

// Entrar al lobby
btnJoin.onclick = () => {
    const name = usernameInput.value.trim();
    if (name) {
        myNickname = name;
        sendAction('joinGame', name);
        usernameInput.disabled = true;
        btnJoin.disabled = true;
    }
};

// Robar del mazo
drawDeck.onclick = () => {
    sendAction('drawCard');
};

// Cantar UNO
btnUno.onclick = () => {
    sendAction('sayUno');
};

// Cantar Corte
btnCorte.onclick = () => {
    sendAction('catchUno');
};

// Resolver ventana emergente (Penalización)
btnResolvePopup.onclick = () => {
    popupModal.classList.add('hidden');
    sendAction('resolvePopup');
};
