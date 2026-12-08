import type {
  CarPartKey,
  CareerState,
  PressQuestion,
  RegulationWeights,
  WeekendEvent,
} from '../state/types';
import { AT } from './constants';
import { pick, R } from '../utils/math';

export const PRESS: PressQuestion[] = [
  [
    'Os jornalistas perguntam sobre a sua última corrida.',
    [
      ['Assumo meus erros', 1, 1, 'A imprensa elogiou a sua maturidade e a equipe gostou da postura.', 1],
      ['Culpo o carro', 2, -2, 'Você se sentiu aliviado, mas os engenheiros ficaram incomodados.', 0],
      ['Sem comentários', 0, 0, 'A resposta passou despercebida. Nada mudou.', 1],
    ],
  ],
  [
    'Rumores dizem que você quer trocar de equipe.',
    [
      ['Estou focado aqui', 0, 1, 'A equipe gostou de ouvir isso.', 1],
      ['Estou aberto a propostas', 2, -1, 'A notícia gerou barulho. Você ganhou confiança, mas a equipe desconfia.', 0],
      ['Não comento rumores', 0, 0, 'O assunto esfriou rápido.', 1],
    ],
  ],
  [
    'Perguntam se você é o favorito do fim de semana.',
    [
      ['Sim, vim para vencer', 2, 0, 'A torcida adorou, mas a pressão sobre você aumentou.', 1],
      ['Vamos com calma', 1, 1, 'Postura equilibrada, e a equipe gostou.', 1],
      ['Depende do clima', 0, 0, 'Resposta neutra, sem repercussão.', 1],
    ],
  ],
];

export const EVS: WeekendEvent[] = [
  [
    'Convite de patrocinador',
    'Uma marca quer você em uma campanha publicitária durante o GP.',
    [
      [
        'Aceitar a campanha',
        () =>
          R() < 0.7
            ? [1, 'A campanha bombou nas redes.', { f: 8 }]
            : [0, 'A campanha foi mal recebida e ainda cansou você.', { f: -3, m: -1 }],
      ],
      ['Recusar', () => [1, 'Você manteve o foco na corrida.', { m: 1 }]],
    ],
  ],
  [
    'Entrevista viral',
    'Um canal famoso convida você para uma conversa descontraída.',
    [
      [
        'Topar a entrevista',
        () =>
          R() < 0.6
            ? [1, 'Você foi carismático e viralizou.', { f: 6 }]
            : [0, 'Uma fala sua virou polêmica.', { f: -5, t: -1 }],
      ],
      ['Passar pela assessoria', () => [1, 'Tudo revisado: pouca repercussão, mas sem riscos.', { f: 2 }]],
    ],
  ],
  [
    'Noite no simulador',
    'O engenheiro oferece uma sessão extra no simulador.',
    [
      [
        'Treinar até tarde',
        () => [1, 'A sessão rendeu aprendizado, mas você dormiu pouco.', { a: [pick(AT)[0], 2], m: -1 }],
      ],
      ['Descansar', () => [1, 'Você acordou renovado.', { m: 2 }]],
    ],
  ],
  [
    'Provocação de um rival',
    'Um rival publicou uma indireta sobre você.',
    [
      [
        'Responder à altura',
        () => [1, 'A resposta deu o que falar, mas a equipe preferia discrição.', { f: 4, t: -1, m: 1 }],
      ],
      ['Ignorar', () => [1, 'Você manteve a postura profissional.', { t: 1 }]],
    ],
  ],
  [
    'Conselho de uma lenda',
    'Um ex-campeão aparece no paddock e oferece dicas.',
    [
      [
        'Ouvir com atenção',
        () => [1, 'Você aprendeu um detalhe valioso.', { a: [pick(['ultra', 'defesa', 'pneus', 'chuva', 'quali'] as const), 2] }],
      ],
      [
        'Seguir o seu plano',
        () =>
          R() < 0.5
            ? [1, 'Você confiou no seu método e ganhou confiança.', { m: 1 }]
            : [0, 'Você ficou com a sensação de ter perdido uma chance.', { m: -1 }],
      ],
    ],
  ],
  [
    'Mal-estar antes do GP',
    'Você acordou indisposto na semana da corrida.',
    [
      [
        'Treinar mesmo assim',
        () =>
          R() < 0.5
            ? [1, 'Passou sem problemas.', {}]
            : [0, 'Você piorou e perdeu o foco.', { a: ['consist', -2], m: -2 }],
      ],
      ['Descansar', () => [1, 'Você se recuperou, mas perdeu um treino.', { m: -1 }]],
    ],
  ],
  [
    'Acerto novo',
    'O engenheiro quer testar um acerto experimental no seu carro.',
    [
      [
        'Testar',
        () =>
          R() < 0.5
            ? [1, 'O acerto novo funcionou.', { c: 1 }]
            : [0, 'O acerto não funcionou e você perdeu tempo de treino.', { m: -1 }],
      ],
      ['Manter o acerto atual', () => [1, 'Você seguiu sem surpresas.', {}]],
    ],
  ],
];

export function getContextualEvents(G: CareerState): WeekendEvent[] {
  const lw = () => Boolean(G.last && G.last.win);
  const lb = () => Boolean(G.last && (G.last.dnf || G.last.errs > 0));
  const lc = () => Boolean(G.last && G.last.cont > 0);
  const lp = () => Boolean(G.last && G.last.pos <= 3 && !G.last.win);
  const lt = () => G.race >= 6 && [...G.D].sort((a, b) => b.pts - a.pts).indexOf(G.P) < 3;

  const list: WeekendEvent[] = [
    [
      'Pressão por título',
      'Depois de vencer com folga, a imprensa já fala em você como favorito ao título.',
      [
        ['Falar em humildade', () => [1, 'A equipe adorou a postura e você manteve o foco.', { t: 1, cf: 2 }]],
        [
          'Cravar que vai brigar pelo título',
          () =>
            R() < 0.6
              ? [1, 'A frase rendeu manchetes e deixou você confiante.', { f: 5, cf: 4 }]
              : [0, 'A pressão aumentou e você ficou tenso.', { cf: -4, m: -1 }],
        ],
      ],
      lw,
    ],
    [
      'Marketing pós-vitória',
      'Patrocinadores querem aproveitar a sua última vitória em uma ação especial.',
      [
        ['Aceitar a ação', () => [1, 'A ação rendeu exposição, mas tomou tempo de descanso.', { f: 7, m: -1 }]],
        ['Recusar e treinar', () => [1, 'Você manteve a rotina de treinos.', { a: [pick(AT)[0], 1] }]],
      ],
      lw,
    ],
    [
      'Conversa sobre o erro',
      'O engenheiro de pista quer revisar o seu erro da última corrida.',
      [
        ['Revisar os dados com ele', () => [1, 'Vocês identificaram o problema e você ganhou confiança.', { cf: 5, t: 1 }]],
        ['Dizer que foi azar', () => [0, 'A equipe achou que você não assumiu a responsabilidade.', { t: -1, cf: -2 }]],
      ],
      lb,
    ],
    [
      'Rival no paddock',
      'Um piloto com quem você teve contato na pista vem falar com você.',
      [
        ['Pedir desculpas', () => [1, 'O clima ficou mais leve entre vocês.', { m: 1, co: 2 }]],
        [
          'Cobrar uma postura melhor',
          () =>
            R() < 0.5
              ? [1, 'Ele reconheceu o erro e vocês se entenderam.', { f: 2 }]
              : [0, 'A discussão foi filmada e virou notícia.', { f: -3, t: -1 }],
        ],
      ],
      lc,
    ],
    [
      'Pódio e expectativa',
      'Depois do pódio, a equipe pergunta se você quer um carro com foco no ritmo.',
      [
        ['Pedir foco no ritmo', () => [1, 'A equipe aceitou e ajustou o carro.', { c: 1 }]],
        ['Manter como está', () => [1, 'Você prefere não mexer no que funciona.', { m: 1 }]],
      ],
      lp,
    ],
    [
      'Disputa pelo título',
      'Você está entre os líderes do campeonato e a pressão aumenta.',
      [
        ['Focar só na próxima corrida', () => [1, 'Você manteve a cabeça fria.', { cf: 3 }]],
        [
          'Falar sobre o título na imprensa',
          () =>
            R() < 0.5
              ? [1, 'A torcida aprovou.', { f: 6 }]
              : [0, 'A pressão pesou sobre você.', { cf: -5, m: -1 }],
        ],
      ],
      lt,
    ],
  ];
  return list.filter((e) => (e[3] ? e[3]() : true));
}

export function pressQ(G: CareerState): PressQuestion {
  const l = G.last;
  if (l && l.win) {
    return [
      'Você venceu a última corrida com folga. Os jornalistas perguntam se já é o favorito ao título.',
      [
        ['Sim, estou no caminho certo', 2, 0, 'A confiança passou na resposta, mas a pressão aumentou.', 1],
        ['Ainda é cedo para falar de título', 1, 1, 'Postura humilde, e a equipe gostou.', 1],
        ['O mérito é da equipe', 0, 2, 'A equipe adorou o reconhecimento.', 1],
      ],
    ];
  }
  if (l && (l.dnf || l.errs > 0)) {
    return ['Os jornalistas perguntam sobre o seu erro na última corrida.', PRESS[0][1]];
  }
  if (l && l.pos <= 3) {
    return [
      'Você subiu ao pódio na última corrida. Como se sente?',
      [
        ['Quero mais, vou atrás da vitória', 2, 0, 'Boa resposta, a torcida gostou.', 1],
        ['Foi um bom resultado da equipe', 0, 1, 'A equipe agradeceu.', 1],
        ['Poderia ter sido melhor', 0, 0, 'Resposta sincera, sem repercussão.', 1],
      ],
    ];
  }
  return pick(PRESS);
}

export const PRE_SEASON_TESTS: {
  id: CarPartKey;
  title: string;
  desc: string;
  bonus: number;
}[] = [
  {
    id: 'm',
    title: 'Mapeamento de Motor & ERS',
    desc: 'Foco em potência de reta e eficiência híbrida (+2.5 Motor, +0.8 Confiabilidade).',
    bonus: 2.5,
  },
  {
    id: 'ae',
    title: 'Túnel de Vento & Assoalho',
    desc: 'Maximiza downforce e estabilidade em curvas de alta (+2.5 Aerodinâmica).',
    bonus: 2.5,
  },
  {
    id: 'su',
    title: 'Cinemática de Suspensão & Pneus',
    desc: 'Reduz desgaste de pneus e melhora tração em zebras (+2.5 Suspensão).',
    bonus: 2.5,
  },
  {
    id: 're',
    title: 'Simulação de Long Run (Resistência)',
    desc: 'Garante confiabilidade e ritmo consistente (+3.0 Confiabilidade, +1.0 Suspensão).',
    bonus: 3.0,
  },
];

export const REGULATION_PRESETS: RegulationWeights[] = [
  { m: 0.35, ae: 0.35, su: 0.3, description: 'Regulamento Equilibrado (Motor 35%, Aero 35%, Suspensão 30%)' },
  { m: 0.48, ae: 0.28, su: 0.24, description: 'Era dos Motores Híbridos (Motor 48%, Aero 28%, Suspensão 24%)' },
  { m: 0.25, ae: 0.48, su: 0.27, description: 'Era do Efeito Solo / Aero (Aero 48%, Suspensão 27%, Motor 25%)' },
  { m: 0.28, ae: 0.3, su: 0.42, description: 'Regulamento de Pneus & Chassi (Suspensão 42%, Aero 30%, Motor 28%)' },
];
