# Leitura bíblica 2027

Plano para ler a Bíblia inteira em 2027, com a leitura de cada dia e o progresso salvo no aparelho. HTML e JavaScript puros, sem build.

Projeto pessoal. Fontes Figtree e Literata (licença livre em `fonts/LICENSE.txt`).

## Publicar no GitHub Pages

1. Envie estes arquivos para a raiz do repositório.
2. Em **Settings > Pages**, escolha **Deploy from a branch**, `main`, `/ (root)`.
3. Abra o endereço no celular uma vez com internet e use **Adicionar à Tela de Início**. Depois disso funciona offline.

## Rodar localmente

```bash
python3 -m http.server 8000
```

Abrir o `index.html` direto pelo arquivo não funciona, porque o navegador bloqueia o `fetch` do JSON.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `index.html` | página e estilos |
| `app.js` | funcionamento |
| `plano.json` | 12 listas, uma por mês, com a leitura de cada dia (`"Gênesis 49–50; Êxodo 1–2"`) |
| `sw.js` | uso sem internet |

Ao mudar qualquer arquivo, aumente a versão de `CACHE` em `sw.js`. É isso que faz aparecer o aviso "Nova versão disponível" para quem já usa o site.

## Progresso

Fica no `localStorage` de cada aparelho, em duas chaves:

- `lb27-lidos`: lista dos dias completos, em que `0` é 1º de janeiro.
- `lb27-parciais`: dias pela metade, com as posições dos capítulos já lidos. `{"0":[0,2]}` é o 1º e o 3º capítulo de 1º de janeiro.

Nada é enviado a nenhum servidor. Para levar a outro aparelho, a tela **Sobre** gera um código que se cola no outro.

Não mude a ordem nem a quantidade de dias em `plano.json` depois de publicado, porque o progresso salvo aponta para essas posições.

## Créditos

- **Plano:** a divisão das leituras é do *Plano de Leitura Bíblica 2027*, do Instituto Bíblico ALIANÇA.
- **Texto bíblico:** não está neste repositório. Os links "Ler online" abrem a Almeida Revista e Atualizada em <https://www.bibliaonline.com.br/>.
- **Fontes:** Figtree e Literata, sob a SIL Open Font License.

Projeto pessoal, gratuito e não oficial. Se você é titular de algum direito e quer corrigir um crédito ou pedir a retirada de um conteúdo, [abra uma issue](https://github.com/caiocesarbrito/leitura-biblica-2027/issues).
