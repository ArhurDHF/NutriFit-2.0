import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NutritionContext {
  user: {
    goals?: {
      dailyCalories?: number;
      dailyProtein?: number;
      dailyCarbs?: number;
      dailyFat?: number;
    };
    targetWeight?: number;
    activityLevel?: string;
  };
  todayMeals: Array<{
    name: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    mealType: string;
  }>;
  todayTotals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { type, context } = await req.json() as { type: 'suggestions' | 'analysis'; context: NutritionContext };
    
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not configured");
    }

    let systemPrompt = "";
    let userPrompt = "";

    if (type === "suggestions") {
      systemPrompt = `Você é um nutricionista especializado em criar sugestões de refeições saudáveis e equilibradas. 
Responda sempre em português brasileiro.
Seja conciso e prático nas sugestões.
Considere os macronutrientes restantes do dia para fazer sugestões balanceadas.`;

      const remaining = {
        calories: (context.user.goals?.dailyCalories || 2000) - context.todayTotals.calories,
        protein: (context.user.goals?.dailyProtein || 150) - context.todayTotals.protein,
        carbs: (context.user.goals?.dailyCarbs || 250) - context.todayTotals.carbs,
        fat: (context.user.goals?.dailyFat || 65) - context.todayTotals.fat,
      };

      userPrompt = `Com base no consumo de hoje, sugira 3 refeições para completar os macros restantes:

Já consumido hoje:
- Calorias: ${context.todayTotals.calories} kcal
- Proteína: ${context.todayTotals.protein}g
- Carboidratos: ${context.todayTotals.carbs}g
- Gordura: ${context.todayTotals.fat}g

Restante para atingir a meta:
- Calorias: ${remaining.calories} kcal
- Proteína: ${remaining.protein}g
- Carboidratos: ${remaining.carbs}g
- Gordura: ${remaining.fat}g

Refeições já feitas: ${context.todayMeals.map(m => m.name).join(', ') || 'Nenhuma'}

Forneça 3 sugestões práticas com nome, ingredientes principais e valores nutricionais aproximados.`;

    } else if (type === "analysis") {
      systemPrompt = `Você é um nutricionista que analisa padrões alimentares e fornece insights personalizados.
Responda sempre em português brasileiro.
Seja encorajador mas honesto sobre pontos de melhoria.
Foque em insights acionáveis.`;

      userPrompt = `Analise o consumo nutricional de hoje e forneça insights:

Metas diárias:
- Calorias: ${context.user.goals?.dailyCalories || 2000} kcal
- Proteína: ${context.user.goals?.dailyProtein || 150}g
- Carboidratos: ${context.user.goals?.dailyCarbs || 250}g
- Gordura: ${context.user.goals?.dailyFat || 65}g

Consumido hoje:
- Calorias: ${context.todayTotals.calories} kcal (${Math.round((context.todayTotals.calories / (context.user.goals?.dailyCalories || 2000)) * 100)}%)
- Proteína: ${context.todayTotals.protein}g (${Math.round((context.todayTotals.protein / (context.user.goals?.dailyProtein || 150)) * 100)}%)
- Carboidratos: ${context.todayTotals.carbs}g (${Math.round((context.todayTotals.carbs / (context.user.goals?.dailyCarbs || 250)) * 100)}%)
- Gordura: ${context.todayTotals.fat}g (${Math.round((context.todayTotals.fat / (context.user.goals?.dailyFat || 65)) * 100)}%)

Refeições de hoje:
${context.todayMeals.map(m => `- ${m.mealType}: ${m.name} (${m.calories} kcal, P:${m.protein}g, C:${m.carbs}g, G:${m.fat}g)`).join('\n') || 'Nenhuma refeição registrada'}

Nível de atividade: ${context.user.activityLevel || 'moderado'}

Forneça:
1. Avaliação geral do dia (2-3 frases)
2. Pontos positivos (1-2)
3. Sugestões de melhoria (1-2)
4. Dica prática para amanhã`;
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
            },
          ],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1024,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Limite de requisições atingido. Tente novamente em alguns minutos." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text || "Não foi possível gerar uma resposta.";

    return new Response(
      JSON.stringify({ content, type }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("AI Nutrition error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
