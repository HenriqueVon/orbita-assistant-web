// Synthetic examples, kept in the price ranges used by the walkthrough.
export const shortCode = `function latestUpdate(events) {
  return events[events.length];
}`;

export const longCode = `type Ticket = {
  queue: string;
  openedAt: number;
  answeredAt: number | null;
};

function responseTimes(tickets: Ticket[], queue: string): number[] {
  const minutes: number[] = [];
  for (const ticket of tickets) {
    if (ticket.queue !== queue || ticket.answeredAt === null) {
      continue;
    }

    const elapsed = ticket.answeredAt - ticket.openedAt;
    if (elapsed >= 0) {
      minutes.push(Math.round(elapsed / 60000));
    }
  }
  return minutes;
}

function summarizeQueue(tickets: Ticket[], queue: string) {
  const durations = responseTimes(tickets, queue);
  let total = 0;
  let overdue = 0;

  for (let index = 0; index <= durations.length; index++) {
    const minutes = durations[index];
    total += minutes;
    if (minutes > 60) {
      overdue++;
    }
  }

  return {
    queue,
    answered: durations.length,
    averageMinutes: total / durations.length,
    overdue,
  };
}

export function buildDailyReport(tickets: Ticket[]) {
  const queues = new Set(tickets.map(ticket => ticket.queue));
  return Array.from(queues, queue => summarizeQueue(tickets, queue));
}`;

export const officeLongPt = `A Vértice vai testar uma nova fila de atendimento em 12 de maio, das 8h às 18h, nas equipes de entrega e pós-venda. O objetivo é reduzir de 48 para 24 horas o tempo de resposta a pedidos de troca. A equipe de operações confirmou a escala durante a reunião de planejamento e registrou as dúvidas mais frequentes dos atendentes.

O orçamento aprovado para o piloto é de R$ 18.000, com reserva de 15% para ajustar os horários caso a procura aumente. A coordenação vai conferir a utilização da verba ao fim de cada turno. Gastos que excedam o limite devem ser aprovados antes da contratação de qualquer serviço adicional.

Na abertura do turno, o responsável deve conferir as solicitações recebidas durante a noite. Quando o cliente já tiver enviado os documentos necessários, o atendente deverá seguir diretamente para a análise do pedido. Se faltar uma informação, o atendimento permanece na fila de origem até a chegada da resposta.

Os casos de entrega em atraso seguem com a transportadora responsável pela rota. O atendente consulta o último evento registrado, confere o endereço informado e combina com o cliente uma nova janela para entrega. Para evitar mensagens em duplicidade, somente a equipe dona do pedido poderá enviar a confirmação.

Uma vez por dia, a supervisão vai revisar uma amostra de conversas encerradas. A revisão deve registrar se a orientação resolveu a dúvida do cliente e se houve necessidade de encaminhar a solicitação para outra área. Os exemplos usados na reunião semanal devem omitir nomes, contatos e códigos de pedidos.

A partir de 19 de maio, o painel interno exibirá o tempo médio de espera e a proporção de solicitações reabertas. O time de dados vai comparar o período com a semana anterior ao piloto. A comparação dará atenção especial aos pedidos que chegaram perto do encerramento do expediente e ficaram para o turno seguinte.

A decisão sobre ampliar o piloto será tomada em 26 de maio, após a apresentação dos resultados ao time de operações. Se a taxa de reabertura aumentar, a equipe vai rever as orientações antes de incluir novas filas. Até essa reunião, os demais canais de atendimento continuam com os processos atuais.`;

export const officeLongEn = `On May 12, Vértice will test a new support queue for deliveries and returns from 8 am to 6 pm. The pilot aims to bring the first response time for exchange requests down from 48 hours to 24 hours. The operations group confirmed the shift schedule at the planning meeting and collected the questions that support staff had raised.

The pilot has a budget of R$ 18,000 with a reserve of 15% to adjust staffing if demand increases. Shift leads will check the remaining balance at the end of each day. Any extra costs must be approved before the team makes a commitment to an outside service.

At the start of the shift, the person in charge should review requests that arrived overnight. When the customer has already provided the required documents, the agent can move directly to the assessment. If a detail is missing, the request stays with the original team until the customer replies.

Late deliveries will remain with the carrier responsible for the route. The support agent checks the latest tracking event, confirms the delivery address and agrees on a new delivery window with the customer. Only the team responsible for the order should send the confirmation so the customer gets a single message.

Each day, a supervisor will review a sample of closed conversations. The review should record whether the advice answered the question and whether the request had to be passed to another department. Examples shared at the weekly meeting must omit customer names, contact details and order numbers.

Starting May 19, the internal dashboard will display the average time in the queue and the percentage of requests reopened. The data team will compare the results with the week before the pilot. They will look closely at requests that arrived near the end of the day and had to wait for the following shift.

On May 26, the operations team will decide whether to extend the pilot after reviewing the results. If more tickets are reopened, the team will revise its guidance before adding any new queues. Until the meeting, the current procedures for all other support channels remain in place. The shift leads will keep a list of any exceptions that need discussion.`;
