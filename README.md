# Bot Painel

Um comando só: `/painel`. Todo o resto é por botões.

## Instalação
1. Instale o Node.js 22 (ou superior a 18.17).
2. Em discord.com/developers/applications crie a aplicação.
3. Em **Bot**: copie o token e ative **Server Members Intent**.
4. Renomeie `.env.example` para `.env` e cole o token.
5. No terminal, dentro da pasta: `npm install` e depois `npm start`.
6. Abra o link de convite que aparece no terminal.
7. Em Configurações do servidor > Cargos, arraste o cargo do bot **para cima** dos cargos que ele vai gerenciar.

## Módulos
| Módulo | O que faz |
|---|---|
| Logs de call | Entrada, saída e troca de call em tempo real (só o dono) |
| Cargos | Dar ou tirar de escolhidos ou de todos; cargo automático na entrada |
| Embeds | Texto, cor, imagens, botões de cargo (clicar de novo remove) |
| Moderação | Multi-ban, ban por ID, desban, expulsar, castigo, mute na call |
| Acesso | Define quem usa o painel (só o dono) |

## Regras de segurança
- Quem tem acesso só modera e gerencia cargos abaixo do próprio cargo.
- Cargos com permissão administrativa não entram em botões nem na entrada automática.
- Administradores do servidor enxergam qualquer canal, inclusive o de logs.

## Hospedagem no Render
1. Envie os arquivos para um repositório no GitHub (sem o `.env`).
2. No Render: **New > Web Service** e conecte o repositório.
3. Build Command: `npm install`. Start Command: `npm start`.
4. Em **Environment**, crie `DISCORD_TOKEN` (e `OWNER_ID`, se precisar). Não crie `PORT`.
5. No plano grátis o serviço dorme após 15 minutos sem acesso. Configure um monitor (ex.: UptimeRobot) para acessar a URL a cada 5 minutos.

As configurações ficam no canal privado `#painel-dados`, criado pelo bot. Não apague esse canal.
