import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog';

const SECTIONS: [string, string][] = [
  ['Quem somos', 'O NutriFit é um projeto acadêmico (Fatec Carapicuíba) de acompanhamento nutricional. Ele não faz diagnóstico, não prescreve dietas e não substitui nutricionista ou médico.'],
  ['Quais dados tratamos', 'Identificação (nome, e-mail, data de nascimento), perfil (sexo, altura, peso-alvo, nível de atividade), metas e registros de refeições, água, peso e atividades. Peso e alimentação podem revelar dados de saúde, por isso pedimos consentimento específico (LGPD, art. 11, I).'],
  ['Para que usamos', 'Exclusivamente para calcular seus indicadores, gerar alertas e sugestões para você mesmo. Não usamos seus dados para publicidade, perfilamento ou decisões sobre você.'],
  ['Inteligência artificial', 'Se você autorizar, metas e totais já calculados pelo sistema são enviados ao serviço de IA — sem nome, e-mail ou data de nascimento. As respostas têm caráter informativo e são identificadas como geradas por IA. A autorização pode ser revogada a qualquer momento.'],
  ['Fotos de refeições', 'A imagem é reduzida no seu navegador, perde os metadados (como localização) e é usada apenas para o reconhecimento. Ela não é armazenada: guardamos somente a lista de alimentos reconhecidos e suas correções.'],
  ['Conversas com o assistente', 'Ficam guardadas por até 90 dias para dar continuidade ao atendimento. Você pode apagar todo o histórico quando quiser.'],
  ['Segurança', 'Senhas com hash scrypt, sessões com token assinado, cada consulta restrita aos dados do próprio usuário, limites de requisição e chave da IA mantida apenas no servidor.'],
  ['Seus direitos (art. 18)', 'Em Configurações › Privacidade você pode consultar e corrigir seus dados, exportá-los em JSON, revogar o consentimento para IA e excluir definitivamente a conta.'],
  ['Idade mínima', 'O cadastro é restrito a maiores de 18 anos, pela combinação de dados de saúde, metas de peso e sugestões automáticas.'],
];

export function PrivacyPolicyContent() {
  return (
    <div className="space-y-4 text-sm text-muted-foreground">
      {SECTIONS.map(([title, text]) => (
        <section key={title}>
          <h3 className="font-semibold text-foreground">{title}</h3>
          <p className="mt-1 leading-relaxed">{text}</p>
        </section>
      ))}
    </div>
  );
}

export function PrivacyPolicyDialog({ trigger }: { trigger: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Política de privacidade e termos de uso</DialogTitle>
          <DialogDescription>Resumo do tratamento de dados no NutriFit, conforme a LGPD (Lei 13.709/2018).</DialogDescription>
        </DialogHeader>
        <PrivacyPolicyContent />
      </DialogContent>
    </Dialog>
  );
}
