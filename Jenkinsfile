
pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        timestamps()
    }

    environment {
        APP_NAME = 'aluguel-veiculos-gateway'
        APP_PORT = '7541'
        SERVICE_NAME = 'aluguel-gateway'
    }

    stages {

        stage('Checkout GitHub') {
            steps {
                checkout([
                    $class: 'GitSCM',
                    branches: [[name: '*/main']],
                    userRemoteConfigs: [[
                        url: 'https://github.com/joboueke/aluguelVeiculosGateway'
                    ]]
                ])
            }
        }

        stage('Fetch Secrets - Infisical') {
            steps {
                withCredentials([
                    string(
                        credentialsId: 'tokenjoaoaluguelveiculo',
                        variable: 'INFISICAL_TOKEN'
                    )
                ]) {
                    sh '''
                        set +x
                        set -eu
                        umask 077
                        rm -f .env

                        npx -y @infisical/cli export \
                            --env="dev" \
                            --path="/gateway" \
                            --format=dotenv \
                            --token="$INFISICAL_TOKEN" \
                            > .env

                            echo "Variaveis carregadas do Infisical:"
                            grep -E '^[A-Za-z_][A-Za-z0-9_]*=' .env | cut -d= -f1

                        test -s .env || {
                            echo "ERRO: .env vazio."
                            exit 1
                        }

                        echo "Variaveis carregadas:"
                        cut -d= -f1 .env

                        for VAR in PORT FROTA_URL RESERVA_URL COBRANCA_URL MANUTENCAO_URL TRUST_PROXY CORS_ORIGINS; do
                            if ! grep -Eq "^${VAR}=.+" .env; then
                                echo "ERRO: Variavel obrigatoria ausente ou vazia: $VAR"
                                exit 1
                            fi
                        done

                        echo "Variaveis obrigatorias verificadas."
                    '''
                }
            }
        }

        stage('Validar Docker Compose') {
            steps {
                sh '''
                    set -eu

                    docker compose --env-file .env config --quiet

                    echo "Docker Compose validado."
                '''
            }
        }

        stage('Construir Imagem Docker') {
            steps {
                sh '''
                    set -eu

                    docker compose --env-file .env build

                    echo "Imagem Docker construida."
                '''
            }
        }

        stage('Deploy Docker') {
            steps {
                sh '''
                    set -eu

                    docker compose --env-file .env up -d --no-build --force-recreate

                    echo "Deploy executado."
                '''
            }
        }

        stage('Verificar Container') {
            steps {
                sh '''
                    set -eu

                    sleep 10

                    RUNNING=$(docker inspect --format '{{.State.Running}}' "$APP_NAME" 2>/dev/null || true)

                    if [ "$RUNNING" != "true" ]; then
                        echo "ERRO: Container nao esta rodando."
                        docker compose logs --tail=50 "$SERVICE_NAME" || true
                        exit 1
                    fi

                    echo "Container em execucao."

                    docker compose ps
                '''
            }
        }

        stage('Health Check') {
            steps {
                sh '''
                    set -eu

                    HEALTH_URL="http://10.136.38.50:${APP_PORT}/health"

                    echo "Verificando Gateway: $HEALTH_URL"

                    for ATTEMPT in 1 2 3 4 5; do

                        HTTP_CODE=$(curl -sS \
                            --connect-timeout 5 \
                            --max-time 10 \
                            -o /dev/null \
                            -w "%{http_code}" \
                            "$HEALTH_URL" || true)

                        if [ "$HTTP_CODE" = "200" ]; then
                            echo "Health check aprovado: HTTP 200."
                            exit 0
                        fi

                        echo "Tentativa $ATTEMPT de 5: HTTP $HTTP_CODE"

                        sleep 5
                    done

                    echo "ERRO: Gateway nao respondeu corretamente."

                    docker compose logs --tail=50 "$SERVICE_NAME" || true

                    exit 1
                '''
            }
        }
    }

    post {
        success {
            echo 'GATEWAY ALUGUEL DE VEICULOS: DEPLOY EXECUTADO COM SUCESSO (porta 7541)'
        }

        failure {
            echo 'GATEWAY ALUGUEL DE VEICULOS: FALHA NA EXECUCAO DO PIPELINE'
        }

        cleanup {
            sh '''
                rm -f .env
            '''
        }
    }
}
