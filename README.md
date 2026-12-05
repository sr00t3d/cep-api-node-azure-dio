# API em Node para buscar endereços em JSON — DIO

Desafio do curso **DIO | Microsoft Application Platform**: **Criando uma API em node para buscar endereços em Json**.

**API pública:** https://cep-api-diolab.azurewebsites.net

![Lista de conteúdos do desafio](docs/desafio-dio.png)

> Escolhi este desafio entre os três mostrados na imagem (roleta com LLMs, flappy bird com LLMs e esta API). Ele aproveita o que já estava na assinatura: Web App Linux em **App Service Plan F1 Free**, sem custo.

## O que a API faz

Consulta a API pública do **ViaCEP** (JSON, sem chave) e devolve o endereço de um CEP ou uma lista de endereços por logradouro.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | Status do serviço e lista de rotas |
| GET | `/cep/:cep` | Busca endereço pelo CEP (8 dígitos) |
| POST | `/cep` | Busca endereço pelo corpo `{ "cep": "01001000" }` |
| GET | `/buscar?uf=SP&localidade=Sao%20Paulo&logradouro=Paulista` | Busca por logradouro, cidade e UF |

## Exemplos verificados no ar

```bash
BASE=https://cep-api-diolab.azurewebsites.net

curl -s $BASE/health
curl -s $BASE/cep/01001000
curl -s -X POST $BASE/cep -H 'Content-Type: application/json' -d '{"cep":"01001000"}'
curl -s "$BASE/buscar?uf=SP&localidade=Sao%20Paulo&logradouro=Paulista"
```

Resposta de `GET /cep/01001000`:

```json
{
  "cep": "01001-000",
  "logradouro": "Praça da Sé",
  "bairro": "Sé",
  "localidade": "São Paulo",
  "uf": "SP",
  "estado": "São Paulo",
  "regiao": "Sudeste",
  "ibge": "3550308",
  "ddd": "11"
}
```

Validações: CEP com menos de 8 dígitosdevolve **HTTP 400**; CEP inexistente devolve **HTTP 404**; falha no ViaCEP devolve **HTTP 502**. CORS liberado para `*` e `OPTIONS` tratado.

## Como foi publicado (camada gratuita)

```bash
# Assinatura Azure for Students — plano F1 Free, região South Africa North
az webapp create --resource-group DIOLAB001 --plan diolab-apim-plan \
  --name cep-api-diolab --runtime "NODE|24-lts"

az webapp config appsettings set --resource-group DIOLAB001 \
  --name cep-api-diolab --settings PORT=8080

# Empacotar (sem dependências externas: só Node puro)
python3 -c "import zipfile; z=zipfile.ZipFile('deploy.zip','w'); z.write('server.js'); z.write('package.json'); z.close()"

az webapp deploy --resource-group DIOLAB001 --name cep-api-diolab \
  --src-path deploy.zip --type zip
```

Resultado: build bem-sucedido, site iniciado, estado `Running`. Testes no ar: health, CEP GET/POST e busca por logradouro retornaram **HTTP 200** com JSON real; CEP inválido retornou **HTTP 400**.

## Insights

- **Node puro**: usei apenas os módulos nativos `node:http` e `fetch` — zero dependências, deploy mais rápido e menor superfície de ataque.
- ** ViaCEP** é pública e não exige token, mas é boa prática tratar timeout (10s) e erros de upstream com `502` em vez de estourar o processo.
- O **App Service Free** tem limites de tempo de execução; para estudo e portfólio é suficiente e não gera cobrança.
- `onlyDigits()` normaliza CEPs com pontos e hífens antes de consultar, evitando erros de formato.
- Possibilidades: trocar ViaCEP por outro provedor, cachear respostas em memória, ou colar a API no APIM já existente (`apimanager001`) para praticar policies e chaves de assinatura.

## Referências

- Laboratório DIO: https://github.com/digitalinnovationone/Microsoft_Application_Platform
- ViaCEP: https://viacep.com.br/
- API publicada: https://cep-api-diolab.azurewebsites.net
