/**
 * Base de alimentos com valores por 100 g.
 * Fonte principal: Tabela Brasileira de Composição de Alimentos (TACO), 4ª ed., NEPA/Unicamp (2011).
 * Itens marcados como "Referência complementar" não constam na TACO e usam valores médios de rótulos/USDA.
 * Os valores devem ser conferidos com a tabela oficial antes de uso clínico.
 */
type Row = [name: string, category: string, kcal: number, protein: number, carbs: number, fat: number, fiber: number, portionLabel: string, portionGrams: number, source?: string];

const C = 'Referência complementar';

export const FOOD_ROWS: Row[] = [
  // Cereais e derivados
  ['Arroz branco cozido', 'Cereais', 128, 2.5, 28.1, 0.2, 1.6, '1 colher de servir (45 g)', 45],
  ['Arroz integral cozido', 'Cereais', 124, 2.6, 25.8, 1.0, 2.7, '1 colher de servir (45 g)', 45],
  ['Pão francês', 'Cereais', 300, 8.0, 58.6, 3.1, 2.3, '1 unidade (50 g)', 50],
  ['Pão de forma integral', 'Cereais', 253, 9.4, 49.9, 3.7, 6.9, '1 fatia (25 g)', 25],
  ['Pão de forma tradicional', 'Cereais', 253, 7.4, 49.0, 2.7, 2.3, '1 fatia (25 g)', 25],
  ['Pão de queijo assado', 'Cereais', 363, 5.1, 34.2, 24.6, 0.6, '1 unidade média (20 g)', 20],
  ['Aveia em flocos', 'Cereais', 394, 13.9, 66.6, 8.5, 9.1, '1 colher de sopa (15 g)', 15],
  ['Macarrão cozido', 'Cereais', 102, 3.4, 19.9, 1.2, 1.5, '1 escumadeira (110 g)', 110, C],
  ['Cuscuz de milho cozido', 'Cereais', 113, 2.2, 25.3, 0.7, 2.1, '1 fatia (100 g)', 100],
  ['Tapioca (goma hidratada)', 'Cereais', 240, 0.5, 59.0, 0.1, 0.5, '1 unidade média (60 g)', 60, C],
  ['Farinha de mandioca torrada', 'Cereais', 365, 1.2, 89.2, 0.3, 6.5, '1 colher de sopa (16 g)', 16],
  ['Farofa pronta', 'Cereais', 406, 2.1, 80.3, 9.1, 7.8, '1 colher de sopa (15 g)', 15],
  ['Granola', 'Cereais', 421, 10.0, 66.0, 13.0, 7.0, '2 colheres de sopa (25 g)', 25, C],
  ['Biscoito cream cracker', 'Cereais', 432, 10.1, 68.7, 14.4, 2.5, '1 unidade (6 g)', 6],
  ['Biscoito recheado de chocolate', 'Cereais', 472, 6.4, 70.5, 19.6, 3.0, '1 unidade (15 g)', 15],
  ['Bolo de chocolate', 'Cereais', 410, 6.2, 54.7, 18.5, 1.4, '1 fatia (60 g)', 60],
  ['Milho verde cozido', 'Cereais', 98, 3.2, 17.1, 2.4, 4.6, '1 espiga (100 g)', 100],
  ['Pipoca com óleo', 'Cereais', 448, 9.9, 70.3, 15.9, 14.3, '1 xícara (10 g)', 10],
  ['Quinoa cozida', 'Cereais', 120, 4.4, 21.3, 1.9, 2.8, '1 colher de servir (45 g)', 45, C],
  // Leguminosas
  ['Feijão carioca cozido', 'Leguminosas', 76, 4.8, 13.6, 0.5, 8.5, '1 concha média (86 g)', 86],
  ['Feijão preto cozido', 'Leguminosas', 77, 4.5, 14.0, 0.5, 8.4, '1 concha média (86 g)', 86],
  ['Lentilha cozida', 'Leguminosas', 93, 6.3, 16.3, 0.5, 7.9, '1 concha média (80 g)', 80],
  ['Grão-de-bico cozido', 'Leguminosas', 164, 8.9, 27.4, 2.6, 7.6, '1 concha média (80 g)', 80, C],
  ['Feijoada', 'Leguminosas', 117, 8.7, 11.6, 6.5, 5.1, '1 concha (150 g)', 150],
  ['Tofu', 'Leguminosas', 64, 6.6, 2.1, 4.0, 0.8, '1 fatia (50 g)', 50],
  ['Amendoim torrado', 'Leguminosas', 606, 22.5, 18.7, 54.0, 7.8, '1 colher de sopa (15 g)', 15],
  ['Pasta de amendoim', 'Leguminosas', 588, 25.0, 20.0, 50.0, 6.0, '1 colher de sopa (15 g)', 15, C],
  // Carnes, aves e peixes
  ['Frango, peito sem pele, grelhado', 'Carnes', 159, 32.0, 0, 2.5, 0, '1 filé médio (100 g)', 100],
  ['Frango, coxa sem pele, cozida', 'Carnes', 167, 26.9, 0, 5.8, 0, '1 unidade (60 g)', 60],
  ['Frango desfiado', 'Carnes', 163, 31.0, 0, 3.5, 0, '2 colheres de sopa (40 g)', 40],
  ['Carne bovina, patinho grelhado', 'Carnes', 219, 35.9, 0, 7.3, 0, '1 bife médio (100 g)', 100],
  ['Carne bovina, alcatra grelhada', 'Carnes', 241, 31.9, 0, 11.6, 0, '1 bife médio (100 g)', 100],
  ['Carne moída refogada', 'Carnes', 212, 26.7, 0, 10.9, 0, '2 colheres de sopa (60 g)', 60],
  ['Carne bovina, fraldinha assada', 'Carnes', 338, 24.2, 0, 26.0, 0, '1 fatia (80 g)', 80],
  ['Lombo de porco assado', 'Carnes', 210, 35.7, 0, 6.4, 0, '1 fatia (80 g)', 80],
  ['Linguiça de porco grelhada', 'Carnes', 296, 23.2, 0, 21.9, 0, '1 gomo (60 g)', 60],
  ['Presunto cozido', 'Carnes', 94, 14.3, 2.1, 2.7, 0, '1 fatia (15 g)', 15],
  ['Peito de peru defumado', 'Carnes', 110, 19.0, 2.0, 2.5, 0, '1 fatia (15 g)', 15, C],
  ['Salmão grelhado', 'Peixes', 229, 23.9, 0, 14.0, 0, '1 posta (100 g)', 100],
  ['Tilápia grelhada', 'Peixes', 128, 26.2, 0, 2.7, 0, '1 filé (100 g)', 100, C],
  ['Pescada branca frita', 'Peixes', 223, 27.4, 5.0, 10.8, 0, '1 filé (100 g)', 100],
  ['Atum em conserva (óleo)', 'Peixes', 166, 26.2, 0, 6.0, 0, '1 lata drenada (120 g)', 120],
  ['Sardinha em conserva (óleo)', 'Peixes', 285, 15.9, 0, 24.0, 0, '1 unidade (25 g)', 25],
  ['Camarão cozido', 'Peixes', 90, 19.0, 0, 1.0, 0, '5 unidades (50 g)', 50],
  // Ovos e laticínios
  ['Ovo de galinha cozido', 'Ovos e laticínios', 146, 13.3, 0.6, 9.5, 0, '1 unidade (50 g)', 50],
  ['Ovo de galinha frito', 'Ovos e laticínios', 240, 15.6, 1.2, 18.6, 0, '1 unidade (50 g)', 50],
  ['Omelete simples', 'Ovos e laticínios', 154, 10.6, 1.0, 11.7, 0, '1 unidade (2 ovos, 110 g)', 110, C],
  ['Leite de vaca integral', 'Ovos e laticínios', 61, 2.9, 4.3, 3.2, 0, '1 copo (200 ml)', 200],
  ['Leite de vaca desnatado', 'Ovos e laticínios', 35, 3.4, 4.9, 0.2, 0, '1 copo (200 ml)', 200],
  ['Iogurte natural integral', 'Ovos e laticínios', 51, 4.1, 1.9, 3.0, 0, '1 pote (170 g)', 170],
  ['Iogurte grego natural', 'Ovos e laticínios', 97, 9.0, 4.0, 5.0, 0, '1 pote (100 g)', 100, C],
  ['Queijo minas frescal', 'Ovos e laticínios', 264, 17.4, 3.2, 20.2, 0, '1 fatia (30 g)', 30],
  ['Queijo muçarela', 'Ovos e laticínios', 330, 22.6, 3.0, 25.2, 0, '1 fatia (15 g)', 15],
  ['Queijo parmesão', 'Ovos e laticínios', 453, 35.6, 1.7, 33.5, 0, '1 colher de sopa (10 g)', 10],
  ['Requeijão cremoso', 'Ovos e laticínios', 257, 9.6, 2.4, 23.4, 0, '1 colher de sopa (30 g)', 30],
  ['Whey protein (pó)', 'Ovos e laticínios', 400, 80.0, 8.0, 6.0, 0, '1 scoop (30 g)', 30, C],
  // Frutas
  ['Banana prata', 'Frutas', 98, 1.3, 26.0, 0.1, 2.0, '1 unidade média (70 g)', 70],
  ['Banana nanica', 'Frutas', 92, 1.4, 23.8, 0.1, 1.9, '1 unidade média (100 g)', 100],
  ['Maçã fuji com casca', 'Frutas', 56, 0.3, 15.2, 0, 1.3, '1 unidade média (130 g)', 130],
  ['Laranja pera', 'Frutas', 37, 1.0, 8.9, 0.1, 0.8, '1 unidade média (140 g)', 140],
  ['Mamão papaia', 'Frutas', 40, 0.5, 10.4, 0.1, 1.0, '1/2 unidade (155 g)', 155],
  ['Manga palmer', 'Frutas', 72, 0.4, 19.4, 0.2, 1.6, '1 unidade média (200 g)', 200],
  ['Abacaxi', 'Frutas', 48, 0.9, 12.3, 0.1, 1.0, '1 fatia (75 g)', 75],
  ['Melancia', 'Frutas', 33, 0.9, 8.1, 0, 0.1, '1 fatia (200 g)', 200],
  ['Melão', 'Frutas', 29, 0.7, 7.5, 0, 0.3, '1 fatia (90 g)', 90],
  ['Morango', 'Frutas', 30, 0.9, 6.8, 0.3, 1.7, '10 unidades (120 g)', 120],
  ['Uva itália', 'Frutas', 53, 0.7, 13.6, 0.2, 0.9, '1 cacho pequeno (100 g)', 100],
  ['Abacate', 'Frutas', 96, 1.2, 6.0, 8.4, 6.3, '2 colheres de sopa (90 g)', 90],
  ['Goiaba vermelha', 'Frutas', 54, 1.1, 13.0, 0.4, 6.2, '1 unidade (170 g)', 170],
  ['Pera', 'Frutas', 53, 0.6, 14.0, 0.1, 3.0, '1 unidade (130 g)', 130],
  ['Kiwi', 'Frutas', 51, 1.3, 11.5, 0.6, 2.7, '1 unidade (75 g)', 75],
  ['Açaí (polpa congelada)', 'Frutas', 58, 0.8, 6.2, 3.9, 2.6, '1 pacote (100 g)', 100],
  ['Tangerina ponkan', 'Frutas', 38, 0.6, 9.6, 0.1, 0.9, '1 unidade (135 g)', 135],
  // Verduras, hortaliças e tubérculos
  ['Alface crespa', 'Hortaliças', 11, 1.3, 1.7, 0.2, 1.8, '3 folhas (30 g)', 30],
  ['Tomate', 'Hortaliças', 15, 1.1, 3.1, 0.2, 1.2, '4 fatias (60 g)', 60],
  ['Cenoura crua', 'Hortaliças', 34, 1.3, 7.7, 0.2, 3.2, '1 colher de sopa ralada (12 g)', 12],
  ['Brócolis cozido', 'Hortaliças', 25, 2.1, 4.4, 0.5, 3.4, '1 ramo (60 g)', 60],
  ['Pepino', 'Hortaliças', 10, 0.9, 2.0, 0, 1.1, '4 fatias (40 g)', 40],
  ['Couve manteiga refogada', 'Hortaliças', 90, 1.7, 8.7, 6.6, 5.7, '1 colher de servir (40 g)', 40],
  ['Abobrinha cozida', 'Hortaliças', 15, 1.1, 3.0, 0.2, 1.6, '1 colher de servir (60 g)', 60],
  ['Beterraba cozida', 'Hortaliças', 32, 1.3, 7.2, 0.1, 1.9, '1 colher de sopa (25 g)', 25],
  ['Chuchu cozido', 'Hortaliças', 19, 0.4, 4.8, 0, 1.0, '1 colher de servir (60 g)', 60],
  ['Repolho cru', 'Hortaliças', 17, 0.9, 3.9, 0.1, 1.9, '1 colher de servir (30 g)', 30],
  ['Espinafre refogado', 'Hortaliças', 67, 2.7, 4.2, 5.4, 2.5, '1 colher de servir (40 g)', 40],
  ['Batata inglesa cozida', 'Tubérculos', 52, 1.2, 11.9, 0, 1.3, '1 unidade média (130 g)', 130],
  ['Batata frita', 'Tubérculos', 267, 5.0, 35.6, 13.1, 8.1, '1 porção pequena (100 g)', 100],
  ['Batata-doce cozida', 'Tubérculos', 77, 0.6, 18.4, 0.1, 2.2, '1 unidade média (150 g)', 150],
  ['Mandioca cozida', 'Tubérculos', 125, 0.6, 30.1, 0.3, 1.6, '1 pedaço (100 g)', 100],
  ['Purê de batata', 'Tubérculos', 89, 1.7, 13.0, 3.5, 1.0, '1 colher de servir (80 g)', 80, C],
  // Óleos, açúcares e outros
  ['Azeite de oliva', 'Óleos e gorduras', 884, 0, 0, 100, 0, '1 colher de sopa (8 ml)', 8],
  ['Óleo de soja', 'Óleos e gorduras', 884, 0, 0, 100, 0, '1 colher de sopa (8 ml)', 8],
  ['Manteiga com sal', 'Óleos e gorduras', 726, 0.4, 0.1, 82.4, 0, '1 ponta de faca (5 g)', 5],
  ['Margarina com sal', 'Óleos e gorduras', 596, 0, 0, 67.4, 0, '1 ponta de faca (5 g)', 5],
  ['Açúcar refinado', 'Açúcares e doces', 387, 0.3, 99.5, 0, 0, '1 colher de chá (5 g)', 5],
  ['Mel de abelha', 'Açúcares e doces', 309, 0, 84.0, 0, 0, '1 colher de sopa (15 g)', 15],
  ['Chocolate ao leite', 'Açúcares e doces', 540, 7.2, 59.6, 30.3, 2.2, '1 quadradinho (10 g)', 10],
  ['Doce de leite', 'Açúcares e doces', 306, 5.5, 59.5, 6.0, 0, '1 colher de sopa (20 g)', 20],
  ['Sorvete de creme', 'Açúcares e doces', 172, 3.5, 22.0, 7.5, 0.5, '1 bola (60 g)', 60, C],
  ['Brigadeiro', 'Açúcares e doces', 390, 4.5, 60.0, 15.0, 1.5, '1 unidade (20 g)', 20, C],
  ['Castanha-do-pará', 'Oleaginosas', 643, 14.5, 15.1, 63.5, 7.9, '2 unidades (8 g)', 8],
  ['Castanha de caju torrada', 'Oleaginosas', 570, 18.5, 29.1, 46.3, 3.7, '10 unidades (15 g)', 15],
  ['Amêndoa torrada', 'Oleaginosas', 581, 18.6, 29.5, 47.3, 11.6, '10 unidades (12 g)', 12],
  ['Nozes', 'Oleaginosas', 620, 14.0, 18.4, 59.4, 7.2, '3 unidades (12 g)', 12],
  // Bebidas
  ['Café coado sem açúcar', 'Bebidas', 9, 0.7, 1.5, 0.1, 0, '1 xícara (50 ml)', 50],
  ['Suco de laranja natural', 'Bebidas', 33, 0.7, 7.6, 0.1, 0, '1 copo (200 ml)', 200],
  ['Refrigerante tipo cola', 'Bebidas', 34, 0, 8.7, 0, 0, '1 lata (350 ml)', 350],
  ['Cerveja pilsen', 'Bebidas', 41, 0.6, 3.3, 0, 0, '1 lata (350 ml)', 350],
  ['Água de coco', 'Bebidas', 22, 0, 5.3, 0, 0.1, '1 copo (200 ml)', 200],
  ['Vitamina de banana com leite', 'Bebidas', 81, 2.9, 13.3, 2.0, 0.8, '1 copo (250 ml)', 250, C],
  // Preparações
  ['Strogonoff de frango', 'Preparações', 157, 14.0, 3.0, 10.0, 0.3, '1 concha (130 g)', 130, C],
  ['Lasanha à bolonhesa', 'Preparações', 164, 9.0, 15.0, 7.5, 1.0, '1 pedaço (200 g)', 200, C],
  ['Pizza de muçarela', 'Preparações', 270, 11.0, 30.0, 11.5, 1.8, '1 fatia (100 g)', 100, C],
  ['Hambúrguer bovino grelhado', 'Preparações', 210, 13.2, 4.2, 16.2, 0, '1 unidade (90 g)', 90],
  ['Coxinha de frango frita', 'Preparações', 283, 9.6, 34.5, 11.8, 5.0, '1 unidade (80 g)', 80],
  ['Pastel de carne frito', 'Preparações', 388, 10.1, 43.1, 20.1, 1.0, '1 unidade (80 g)', 80],
  ['Salada de legumes cozidos', 'Preparações', 35, 1.5, 6.5, 0.3, 2.5, '1 prato raso (100 g)', 100, C],
  ['Sopa de legumes', 'Preparações', 32, 1.2, 5.0, 0.8, 1.2, '1 concha (150 g)', 150, C],
  ['Tapioca com queijo', 'Preparações', 260, 7.0, 40.0, 8.0, 0.5, '1 unidade (100 g)', 100, C],
  ['Panqueca de carne', 'Preparações', 200, 10.0, 18.0, 9.5, 0.8, '1 unidade (100 g)', 100, C],
];

export interface ActivityCatalogItem {
  name: string;
  description: string;
  met: { low: number; moderate: number; high: number };
}

/** Valores MET aproximados do Compêndio de Atividades Físicas (Ainsworth et al., 2011). kcal = MET × peso(kg) × horas. */
export const ACTIVITY_CATALOG: ActivityCatalogItem[] = [
  { name: 'Caminhada', description: 'Leve a acelerada', met: { low: 2.8, moderate: 3.5, high: 5.0 } },
  { name: 'Corrida', description: 'Trote a ritmo forte', met: { low: 7.0, moderate: 9.8, high: 11.5 } },
  { name: 'Ciclismo', description: 'Passeio a treino', met: { low: 4.0, moderate: 6.8, high: 10.0 } },
  { name: 'Natação', description: 'Recreativa a competitiva', met: { low: 5.8, moderate: 7.0, high: 9.8 } },
  { name: 'Musculação', description: 'Treino de força', met: { low: 3.5, moderate: 5.0, high: 6.0 } },
  { name: 'Yoga', description: 'Hatha a power yoga', met: { low: 2.5, moderate: 3.0, high: 4.0 } },
  { name: 'Treino HIIT', description: 'Intervalado de alta intensidade', met: { low: 6.0, moderate: 8.0, high: 10.0 } },
  { name: 'Futebol', description: 'Recreativo a competitivo', met: { low: 7.0, moderate: 8.0, high: 10.0 } },
  { name: 'Dança', description: 'Aeróbica, zumba, salão', met: { low: 3.0, moderate: 5.0, high: 7.3 } },
  { name: 'Pilates', description: 'Solo ou aparelhos', met: { low: 2.8, moderate: 3.0, high: 4.0 } },
  { name: 'Funcional / Crossfit', description: 'Circuito funcional', met: { low: 5.0, moderate: 6.0, high: 8.0 } },
  { name: 'Spinning', description: 'Bicicleta ergométrica em aula', met: { low: 5.5, moderate: 7.0, high: 8.5 } },
  { name: 'Lutas', description: 'Boxe, muay thai, jiu-jitsu', met: { low: 5.5, moderate: 7.8, high: 10.3 } },
  { name: 'Tarefas domésticas', description: 'Limpeza, jardinagem', met: { low: 2.3, moderate: 3.3, high: 4.0 } },
];

export interface RecipeTemplate {
  id: string;
  name: string;
  description: string;
  mealTypes: ('Café da manhã' | 'Almoço' | 'Jantar' | 'Lanche')[];
  prepTime: string;
  image: string;
  items: { food: string; grams: number }[];
  instructions: string[];
}

/** Receitas compostas a partir da base — os nutrientes são calculados pelo sistema, não digitados. */
export const RECIPES: RecipeTemplate[] = [
  {
    id: 'prato-brasileiro',
    name: 'Prato brasileiro equilibrado',
    description: 'Arroz, feijão, frango grelhado e salada',
    mealTypes: ['Almoço', 'Jantar'],
    prepTime: '30 min',
    image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600',
    items: [
      { food: 'Arroz branco cozido', grams: 120 },
      { food: 'Feijão carioca cozido', grams: 86 },
      { food: 'Frango, peito sem pele, grelhado', grams: 120 },
      { food: 'Alface crespa', grams: 30 },
      { food: 'Tomate', grams: 60 },
      { food: 'Azeite de oliva', grams: 5 },
    ],
    instructions: ['Grelhe o frango temperado', 'Sirva com arroz e feijão', 'Monte a salada e regue com azeite'],
  },
  {
    id: 'bowl-aveia',
    name: 'Bowl de aveia com frutas',
    description: 'Iogurte natural, aveia, banana, morango e mel',
    mealTypes: ['Café da manhã', 'Lanche'],
    prepTime: '5 min',
    image: 'https://images.unsplash.com/photo-1517673400267-0251440c45dc?w=600',
    items: [
      { food: 'Iogurte natural integral', grams: 170 },
      { food: 'Aveia em flocos', grams: 30 },
      { food: 'Banana prata', grams: 70 },
      { food: 'Morango', grams: 60 },
      { food: 'Mel de abelha', grams: 10 },
    ],
    instructions: ['Coloque o iogurte na tigela', 'Adicione aveia e frutas picadas', 'Finalize com mel'],
  },
  {
    id: 'omelete-integral',
    name: 'Omelete com pão integral',
    description: 'Omelete de 2 ovos, queijo minas e pão integral',
    mealTypes: ['Café da manhã', 'Jantar'],
    prepTime: '10 min',
    image: 'https://images.unsplash.com/photo-1510693206972-df098062cb71?w=600',
    items: [
      { food: 'Omelete simples', grams: 110 },
      { food: 'Queijo minas frescal', grams: 30 },
      { food: 'Pão de forma integral', grams: 50 },
      { food: 'Tomate', grams: 40 },
    ],
    instructions: ['Bata os ovos e prepare a omelete', 'Adicione o queijo', 'Sirva com pão integral e tomate'],
  },
  {
    id: 'salmao-batata-doce',
    name: 'Salmão com batata-doce e brócolis',
    description: 'Rico em proteína e gorduras boas',
    mealTypes: ['Almoço', 'Jantar'],
    prepTime: '35 min',
    image: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=600',
    items: [
      { food: 'Salmão grelhado', grams: 120 },
      { food: 'Batata-doce cozida', grams: 150 },
      { food: 'Brócolis cozido', grams: 80 },
    ],
    instructions: ['Asse ou grelhe o salmão', 'Cozinhe a batata-doce e o brócolis no vapor', 'Sirva tudo junto'],
  },
  {
    id: 'salada-frango',
    name: 'Salada de frango grelhado',
    description: 'Folhas, tomate, pepino, frango e azeite',
    mealTypes: ['Almoço', 'Jantar'],
    prepTime: '20 min',
    image: 'https://images.unsplash.com/photo-1546793665-c74683f339c1?w=600',
    items: [
      { food: 'Frango, peito sem pele, grelhado', grams: 150 },
      { food: 'Alface crespa', grams: 60 },
      { food: 'Tomate', grams: 80 },
      { food: 'Pepino', grams: 50 },
      { food: 'Azeite de oliva', grams: 8 },
    ],
    instructions: ['Grelhe o frango', 'Lave e corte os vegetais', 'Misture e regue com azeite'],
  },
  {
    id: 'tapioca-frango',
    name: 'Tapioca de frango com queijo',
    description: 'Lanche prático e proteico',
    mealTypes: ['Café da manhã', 'Lanche', 'Jantar'],
    prepTime: '10 min',
    image: 'https://images.unsplash.com/photo-1528207776546-365bb710ee93?w=600',
    items: [
      { food: 'Tapioca (goma hidratada)', grams: 60 },
      { food: 'Frango desfiado', grams: 60 },
      { food: 'Queijo minas frescal', grams: 20 },
    ],
    instructions: ['Espalhe a goma na frigideira', 'Recheie com frango e queijo', 'Dobre e sirva'],
  },
  {
    id: 'atum-batata',
    name: 'Atum com batata e salada',
    description: 'Prático e com boa proteína',
    mealTypes: ['Almoço', 'Jantar'],
    prepTime: '15 min',
    image: 'https://images.unsplash.com/photo-1604909052743-94e838986d24?w=600',
    items: [
      { food: 'Atum em conserva (óleo)', grams: 100 },
      { food: 'Batata inglesa cozida', grams: 150 },
      { food: 'Tomate', grams: 60 },
      { food: 'Alface crespa', grams: 30 },
    ],
    instructions: ['Cozinhe as batatas', 'Misture com atum escorrido', 'Sirva com salada'],
  },
  {
    id: 'lentilha-legumes',
    name: 'Lentilha com arroz integral e legumes',
    description: 'Opção vegetariana rica em fibras',
    mealTypes: ['Almoço', 'Jantar'],
    prepTime: '30 min',
    image: 'https://images.unsplash.com/photo-1547592180-85f173990554?w=600',
    items: [
      { food: 'Lentilha cozida', grams: 120 },
      { food: 'Arroz integral cozido', grams: 100 },
      { food: 'Abobrinha cozida', grams: 60 },
      { food: 'Cenoura crua', grams: 30 },
      { food: 'Azeite de oliva', grams: 5 },
    ],
    instructions: ['Cozinhe a lentilha', 'Refogue os legumes', 'Sirva com arroz integral'],
  },
  {
    id: 'shake-proteico',
    name: 'Shake de whey com banana',
    description: 'Pós-treino rápido',
    mealTypes: ['Lanche'],
    prepTime: '3 min',
    image: 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=600',
    items: [
      { food: 'Whey protein (pó)', grams: 30 },
      { food: 'Leite de vaca desnatado', grams: 250 },
      { food: 'Banana prata', grams: 70 },
    ],
    instructions: ['Bata tudo no liquidificador'],
  },
  {
    id: 'patinho-mandioca',
    name: 'Patinho com mandioca e couve',
    description: 'Clássico brasileiro, rico em ferro',
    mealTypes: ['Almoço', 'Jantar'],
    prepTime: '40 min',
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600',
    items: [
      { food: 'Carne bovina, patinho grelhado', grams: 120 },
      { food: 'Mandioca cozida', grams: 120 },
      { food: 'Couve manteiga refogada', grams: 40 },
    ],
    instructions: ['Grelhe o patinho', 'Cozinhe a mandioca', 'Refogue a couve e sirva'],
  },
];
