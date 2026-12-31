# Teste de volume (GES-003)

Tudo com OS **fictícias**, numa máquina de teste. Nada toca o banco principal nem a NAVE TESTE.

- `testes/banco/teste_os_sem_limite.py 500,5000,50000,100000`: precisão e tempo no banco (precisa da réplica local, ver `testes/banco/LEIA.md`).
- `testes/volume/roda.sh 500 5000 50000 100000`: abre o app e a Gestão de verdade contra um PostgREST local (`PGRST=/caminho/postgrest`) e mede.
- `testes/os_sem_limite.py`: comportamento das telas com servidor simulado. Roda no portão.
