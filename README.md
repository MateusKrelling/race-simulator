# Pit Wall v2 — Simulador de F1 & Pilotagem Top-Down

Evolução do simulador **Pit Wall** para TypeScript + Vite + HTML5 Canvas 2D a 60 FPS, combinando **gestão estratégica de Pit Wall** com **Modo Pilotagem Top-Down em tempo real**.

## Principais Recursos

- **Modo Híbrido Livre (`Tab` ou botão no HUD):**
  - **Modo Pit Wall:** Controle agressividade, defesa, pneus, bateria (ERS), paradas no box e velocidade da simulação (`1x`, `2x`, `4x`, `8x`).
  - **Modo Pilotagem Top-Down (60 FPS):** Assuma o volante a qualquer momento sem dessincronizar posições, voltas, pneus, bateria, combustível ou penalidades.
- **Controles de Pilotagem:**
  - `W` / `S` (ou `↑` / `↓`): Acelerar / Frear e Ré
  - `A` / `D` (ou `←` / `→`): Esterçar (sensibilidade ajustada pela velocidade)
  - `Espaço`: Ativar/desativar **ERS (Bateria)**
  - `P`: Solicitar **Pit Stop** (agenda entrada automática no pit lane)
  - `Tab`: Alternar entre **Pit Wall** e **Pilotagem Top-Down**
- **Física Realista Top-Down:**
  - Influência direta dos atributos do carro (`Motor`, `Aerodinâmica`, `Suspensão`, `Confiabilidade`), curva de aderência por composto (`Macio`, `Médio`, `Duro`, `Chuva`), degradação acima de 70%, temperatura de pneus e freios, pista molhada/fora de pista, vácuo (*slipstream*), zonas de **DRS**, marcas de freada, partículas e penalidades (+5s por limites de pista/colisões).
- **Visual Realista F1 & Personalização:**
  - Carro monoposto moderno em Top-Down com asa dianteira (e dano visual), suspensão, 4 rodas expostas com esterçamento e faixa lateral do composto, sidepods com pintura exclusiva por equipe (F2 Apex Acesso e F1 Apex Pro), Halo, capacete customizado visível no cockpit, asa traseira com abertura animada de DRS e LED traseiro piscante.
  - **Editor de Piloto e Capacete** na criação de carreira e acessível no Hub entre corridas.
- **Simulação & Novos Eventos:**
  - Safety Car (SC), Virtual Safety Car (VSC), peso de combustível, estratégia inteligente de 1 ou 2 paradas dos bots.
  - Novos eventos de corrida: Falha de Telemetria, Safety Car Estratégico, Bandeira Preta e Laranja (Dano na Asa), Chuva Localizada / Pista Secando e Superaquecimento do Motor.
  - Novos eventos de carreira: Testes de Pré-Temporada, Mudança de Regulamento da FIA entre temporadas, Ultimato da Diretoria e Sondagens de Contrato no Meio da Temporada.

## Como Rodar

```bash
npm install
npm run dev
```

Para build de produção:

```bash
npm run build
npm run preview
```