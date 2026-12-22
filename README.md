# Simulados ENA 2027 – ProfEPT

Plataforma de estudos para o Exame Nacional de Acesso (ENA 2027) do Mestrado ProfEPT.
React + Vite, login com conta Google, cadastro com liberação pelo administrador, progresso no Firebase e publicação no GitHub Pages.

## Perfis de acesso
| Perfil | O que faz |
|---|---|
| Professor | Entra com a conta Google. No primeiro acesso fica **aguardando liberação**. Depois de liberado, faz simulados (prova e estudo), ouve os áudios, vê correção, histórico e fila de revisão. |
| Administrador | Tudo do professor, mais a tela **Administração**: libera, bloqueia, exclui cadastros, torna outro professor administrador e vê o desempenho de cada um. |

O administrador principal é definido pelo e-mail em `src/config.js` e em `firestore.rules`. Ele entra já liberado.

---

## Passo a passo

### Parte A – Firebase (console.firebase.google.com)
1. **Criar o projeto:** "Adicionar projeto" > nome `simulados-ena-profept` > o Google Analytics pode ficar desativado > "Criar projeto".
2. **Login com Google:** menu Criação > **Authentication** > "Vamos começar" > aba "Método de login" > **Google** > ativar > escolha o e-mail de suporte > "Salvar".
3. **Banco de dados:** menu Criação > **Firestore Database** > "Criar banco de dados" > local **southamerica-east1 (São Paulo)** > **modo de produção** > "Criar".
4. **Regras de segurança:** no Firestore, aba **Regras** > apague tudo > cole o conteúdo do arquivo `firestore.rules` **depois de trocar `seu-email@gmail.com` pelo seu e-mail Google** > "Publicar".
5. **Registrar o app web:** engrenagem > "Configurações do projeto" > "Seus apps" > ícone **</>** > apelido `simulados` > "Registrar app" (não marque o Hosting). Copie os valores do bloco `firebaseConfig`.
6. **Domínio autorizado:** Authentication > aba "Configurações" > "Domínios autorizados" > "Adicionar domínio" > `SEU-USUARIO.github.io` (troque pelo seu usuário do GitHub; se usar domínio próprio, adicione-o também).

### Parte B – Ajustar 3 arquivos (no Bloco de Notas ou direto no GitHub)
7. `src/firebaseConfig.js`: cole os valores copiados no passo 5.
8. `src/config.js`: troque `seu-email@gmail.com` pelo seu e-mail Google (o mesmo do passo 4).
9. `firestore.rules`: confira se está com o mesmo e-mail (é a cópia do que foi publicado no passo 4).

### Parte C – GitHub (github.com, pelo navegador)
10. **Criar o repositório:** "+" > "New repository" > nome `Simulados-ENA-ProfEPT` > **Public** > "Create repository".
11. **Enviar os arquivos:** clique em "uploading an existing file" e arraste o **conteúdo** da pasta descompactada (não arraste `node_modules` nem `dist`) > "Commit changes".
    - Se a pasta `.github` não aparecer no Windows (pasta oculta), crie pelo GitHub: "Add file" > "Create new file" > nome `.github/workflows/deploy.yml` > cole o conteúdo do arquivo > "Commit".
    - O GitHub aceita até 100 arquivos por envio; se precisar, envie a pasta `public/audio` num segundo envio.
12. **Ligar o GitHub Pages:** "Settings" > "Pages" > em "Build and deployment", Source: **GitHub Actions**.
13. **Publicação:** aba "Actions" > aguarde o fluxo "Publicar no GitHub Pages" ficar verde (1 a 2 minutos). O endereço aparece no fluxo e em Settings > Pages, por exemplo `https://SEU-USUARIO.github.io/Simulados-ENA-ProfEPT/`.

Toda vez que você atualizar um arquivo pelo GitHub, o site é republicado sozinho.

### Parte D – Primeiro uso
14. Abra o endereço e clique em **Entrar com Google** com o seu e-mail de administrador: você entra direto, com o botão **Administração** no topo.
15. O professor abre o mesmo endereço e entra com a conta Google dele. Aparece "Cadastro recebido, aguardando liberação".
16. Em **Administração > Aguardando liberação**, clique em **Liberar**. A tela do professor abre os simulados sozinha, sem ele precisar sair.
17. Na mesma tela você pode **Bloquear**, **Excluir**, **Tornar administrador** e ver o **Desempenho** de cada professor.

---

## Áudio com a voz Alex
Os áudios ("Ouvir o contexto", "Ouvir a questão", "Ouvir comentário") são gravados com a voz Alex (Kokoro, `pm_alex`) e ficam em `public/audio`.
Se faltar algum clipe, a plataforma usa a voz do navegador como reserva.

Para narrar de novo depois de editar o banco (no computador com a Voz Alex instalada):
```
npm install
node scripts/audio/listar-clipes.js          # lista as falas em scripts/audio/clipes.json
python scripts/audio/gerar_audio.py          # narra só o que ainda não existe (pode interromper e continuar)
python scripts/audio/empacotar_audio.py      # junta em public/audio/*.mp3 + clipes.json (precisa do ffmpeg)
```
Use o Python da instalação da Voz Alex (`C:\VozAlex\.venv\Scripts\python.exe`) e aponte os modelos com a variável `VOZ_ALEX_MODELOS=C:\VozAlex\modelos`.
Depois envie a pasta `public/audio` ao GitHub.

## Onde editar o conteúdo
- `src/data/t01.js` a `t10.js`: afirmativas `[1 ou 0, "grupo", "afirmativa", "justificativa"]` (1 = verdadeira). Afirmativas do mesmo grupo nunca aparecem juntas. Para acrescentar, use grupos novos no fim (não renomeie os existentes).
- `src/data/ctx.js`: textos de "Ouvir o contexto".
- `src/data/fixas.js`: questões fixas de lacunas e associação.

## Rodar no computador (opcional)
```
npm install
npm test        # simula 100 simulados e confere a fila de revisão
npm run dev
```

## Ouvir a bibliografia

A aba **Ouvir a bibliografia** traz um resumo de estudo narrado (voz Alex) de cada texto, em partes de 2 a 3 minutos,
com link para o texto original e um botão para fazer 10 questões só daquele texto. O artigo de Ciavatta (2023), que tem
licença CC BY 4.0, também tem a narração integral e o PDF hospedado em `public/textos/`.

- Resumos (texto): `scripts/biblio/resumos/r0.json` a `r9.json`; narração integral: `c1.json`.
- Áudios: `public/biblio/*.mp3` e o índice `public/biblio/manifesto.json`.
- Para regenerar depois de editar um resumo (na raiz do projeto, com os modelos da voz em `scripts/audio/modelos`):
  `mkdir -p scripts/biblio/cache && python3 scripts/biblio/narrador.py` (gera só o que mudou; crie `scripts/biblio/cache/FIM` para encerrar)
  e depois `python3 scripts/biblio/manifesto.py`.
