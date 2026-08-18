//
// ==============================
// CONFIGURAÇÃO GLOBAL
// ==============================
//
let breaks = [];
let cores = [];
let numClasses = 3;
let paletaAtual = "Reds";

let mapa;
let camadaGeojson;

let cidadeAtual = "americana";
let eleicaoAtual = "2022";
let visualizacaoAtual = "indicador";

let indicadorAtual = "moradores";
let categoriasMaisVotados = [];
let coresCategorias = {};

const camposIgnorados = [
    "id_2022",
    "NM_LOCAL_VOTACAO",

    "mais_votado_numero",
    "mais_votado_percentual",
    "mais_votado_nome",

    "segundo_mais_votado_numero",
    "segundo_mais_votado_percentual",
    "segundo_mais_votado_nome",

    "locais_agregados",
    "origem_votacao",
    "geometry"
];

const zoomExtraPorCidade = {
    "campinas": 1,
    "americana": 1,
    "limeira": 1,
    "piracicaba": 1,
    "guarulhos": 1,
    "franca": 1,
    "jundiaí": 1,
    "indaiatuba": 1,
    "paulínia": 1,
    "sorocaba": 1,
    "são paulo1": 0,
    "são paulo2": 0
};

let dadosGeo = null;
//
// ==============================
// MAPA
// ==============================
//


function ehCandidato(campo) {

    if (
        camposIgnorados.includes(campo)
    ) {
        return false;
    }

    return /^\d+_/.test(campo);

}



function obterCampos() {

    if (
        !dadosGeo ||
        !dadosGeo.features ||
        !dadosGeo.features.length
    ) {
        return [];
    }

    return Object.keys(
        dadosGeo.features[0].properties
    );

}

function iniciarMapa() {

    mapa = L.map("map").setView([-22.73, -47.33], 12);

    L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            maxZoom: 19,
            crossOrigin: true
        }
    ).addTo(mapa);

}

//
// ==============================
// CARREGAR GEOJSON
// ==============================
//

async function carregarGeojson() {

    const resposta =
        await fetch(
            `data/${eleicaoAtual}/${cidadeAtual}.geojson`
        );

    if (!resposta.ok) {

        console.error(
            "Erro ao carregar:",
            resposta.status,
            resposta.statusText
        );

        return;
    }

    dadosGeo =
        await resposta.json();

    carregarIndicadores();

    desenharMapa(true);

}

//
// ==============================
// JENKS
// ==============================
//

function calcularJenks(valores, n) {

    const valoresUnicos =
        [...new Set(valores)];

    const classes =
        Math.min(n, valoresUnicos.length);

    return ss.jenks(valores, classes);

}

//
// ==============================
// CORES
// ==============================
//

function gerarCores(n) {
    return chroma.scale(paletaAtual).colors(n);
}

function getCor(valor) {

    if (valor === null || valor === undefined) {
        return "#cccccc";
    }

    for (let i = 0; i < breaks.length - 1; i++) {

        if (
            valor >= breaks[i] &&
            valor <= breaks[i + 1]
        ) {
            return cores[i];
        }

    }

    return cores[cores.length - 1];

}

function atualizarClassificacao() {

    if (
        visualizacaoAtual === "mais_votado"
    ) {

        prepararCategoriasMaisVotados();

        breaks = [];
        cores = [];

        return;
    }

    const valores =
        dadosGeo.features
            .map(feature =>
                obterValor(feature)
            )
            .filter(
                valor =>
                    valor !== null &&
                    valor !== undefined &&
                    !isNaN(Number(valor))
            )
            .map(Number);

    if (valores.length === 0) {

        breaks = [];
        cores = [];

        return;
    }

    breaks =
        calcularJenks(
            valores,
            numClasses
        );

    cores =
        gerarCores(
            breaks.length - 1
        );

}

//
// ==============================
// DESENHAR MAPA
// ==============================
//

function desenharMapa(reenquadrar = false) {

    if (!dadosGeo) return;

    atualizarClassificacao();

    if (camadaGeojson) {
        mapa.removeLayer(camadaGeojson);
    }

    camadaGeojson =
        L.geoJSON(
            dadosGeo,
            {

                style: function(feature) {

                    return {
                        color: "#555",
                        weight: 1,
                        fillOpacity: 0.7,
                        fillColor:
                            obterCor(feature)
                    };

                },

                onEachFeature:
                    configurarFeature

            }
        ).addTo(mapa);

    if (reenquadrar) {
        enquadrarMapa();
    }

    criarLegenda();

}

async function mudarCidade() {

    cidadeAtual =
        document.getElementById("cidade").value;

    await carregarGeojson();

}

function atualizarMapa() {

    if (!camadaGeojson || !mapa) return;

    atualizarClassificacao();

    camadaGeojson.setStyle(
        function(feature) {

            return {
                color: "#555",
                weight: 1,
                fillOpacity: 0.7,
                fillColor:
                    obterCor(feature)
            };

        }
    );

    camadaGeojson.eachLayer(
        function(layer) {

            configurarFeature(
                layer.feature,
                layer
            );

        }
    );

    criarLegenda();
}


function enquadrarMapa() {

    if (!camadaGeojson) return;


    const bounds =
        camadaGeojson.getBounds();


    mapa.fitBounds(
        bounds,
        {
            padding: [50,50],
            animate:false
        }
    );

}

//
// ==============================
// LEGENDA
// ==============================
//

function criarLegenda() {

    const old =
        document.getElementById("legend");

    if (old) {
        old.remove();
    }

    let legend =
        L.control({
            position: "bottomright"
        });

    legend.onAdd =
        function() {

            let div =
                L.DomUtil.create(
                    "div",
                    "info legend"
                );

            div.id = "legend";

            if (
                visualizacaoAtual ===
                "mais_votado"
            ) {

                div.innerHTML =
                    "<b>Mais votados</b><br><br>";

                categoriasMaisVotados
                    .forEach(numero => {

                        const cor =
                            coresCategorias[
                                numero
                            ];

                        const feature =
                            dadosGeo.features.find(
                                f =>
                                    String(
                                        f.properties
                                            .mais_votado_numero
                                    ) === numero
                            );

                        const nome =
                            feature
                                ?.properties
                                ?.mais_votado_nome
                            || "";

                        div.innerHTML += `
                            <div>
                                <i style="
                                    background:${cor};
                                    width:18px;
                                    height:18px;
                                    display:inline-block;
                                    margin-right:6px;
                                "></i>

                                ${numero}
                                ${
                                    nome
                                        ? " — " + nome
                                        : ""
                                }
                            </div>
                        `;

                    });

                return div;

            }

            if (
                breaks.length < 2
            ) {

                return div;

            }

            for (
                let i = 0;
                i < breaks.length - 1;
                i++
            ) {

                div.innerHTML += `
                    <div>
                        <i style="
                            background:${cores[i]};
                            width:18px;
                            height:18px;
                            display:inline-block;
                            margin-right:6px;
                        "></i>

                        ${breaks[i].toFixed(3)}
                        –
                        ${breaks[i + 1].toFixed(3)}
                    </div>
                `;

            }

            return div;

        };

    legend.addTo(mapa);

}

//
// ==============================
// INDICADORES
// ==============================
//

function carregarIndicadores() {

    const select =
        document.getElementById("indicador");

    const label =
        select.previousElementSibling;

    select.innerHTML = "";

    // =================================
    // MAIS VOTADO
    // =================================

    if (
        visualizacaoAtual === "mais_votado"
    ) {

        label.textContent =
            "Visualização";

        const opt =
            document.createElement("option");

        opt.value =
            "mais_votado";

        opt.textContent =
            "Candidato mais votado";

        select.appendChild(opt);

        select.disabled = true;

        indicadorAtual =
            "mais_votado";

        return;
    }

    // =================================
    // MARGEM
    // =================================

    if (
        visualizacaoAtual === "margem"
    ) {

        label.textContent =
            "Visualização";

        const opt =
            document.createElement("option");

        opt.value =
            "margem";

        opt.textContent =
            "Margem de vitória";

        select.appendChild(opt);

        select.disabled = true;

        indicadorAtual =
            "margem";

        return;
    }

    // =================================
    // MENU NORMAL
    // =================================

    select.disabled = false;

    const campos =
        obterCampos();

    let camposDisponiveis = [];

    // =================================
    // INDICADORES
    // =================================

    if (
        visualizacaoAtual === "indicador"
    ) {

        label.textContent =
            "Indicador";

        camposDisponiveis =
            campos.filter(campo => {

                return (
                    !camposIgnorados.includes(
                        campo
                    )
                    &&
                    !ehCandidato(campo)
                );

            });

    }

    // =================================
    // CANDIDATOS
    // =================================

    else if (
        visualizacaoAtual === "candidato"
    ) {

        label.textContent =
            "Candidato";

        camposDisponiveis =
            campos.filter(campo =>
                ehCandidato(campo)
            );

    }

    // =================================
    // SEM CAMPOS
    // =================================

    if (
        camposDisponiveis.length === 0
    ) {

        const opt =
            document.createElement(
                "option"
            );

        opt.value = "";

        opt.textContent =
            "Nenhum candidato encontrado";

        select.appendChild(opt);

        indicadorAtual =
            null;

        console.log(
            "Campos encontrados:",
            campos
        );

        return;
    }

    // =================================
    // CRIAR MENU
    // =================================

    camposDisponiveis.forEach(
        campo => {

            const opt =
                document.createElement(
                    "option"
                );

            opt.value =
                campo;

            opt.textContent =
                nomeCampoFormatado(
                    campo
                );

            select.appendChild(opt);

        }
    );

    // =================================
    // SELEÇÃO
    // =================================

    if (
        indicadorAtual &&
        camposDisponiveis.includes(
            indicadorAtual
        )
    ) {

        select.value =
            indicadorAtual;

    }

    else {

        indicadorAtual =
            camposDisponiveis[0];

        select.value =
            indicadorAtual;

    }

}

function nomeCidadeFormatado() {

    const select =
        document.getElementById("cidade");

    return select.options[
        select.selectedIndex
    ].text;

}
const nomesIndicadores = {
    moradores: "Moradores",
    perc_mulheres: "% Mulheres",
    perc_jovens: "% Jovens",
    renda_media: "Renda Média"
};

function nomeCampoFormatado(campo) {

    if (
        nomesIndicadores[campo]
    ) {

        return nomesIndicadores[campo];

    }

    if (
        ehCandidato(campo)
    ) {

        const partes =
            campo.split("_");

        const numero =
            partes.shift();

        const nome =
            partes.join(" ");

        return `${numero} — ${nome}`;

    }

    return campo;

}

function nomeIndicadorFormatado() {

    return nomesIndicadores[indicadorAtual]
        || indicadorAtual;

}

///
// ==============================
// EXPORTAR JPEG
// ==============================
//

//
// ==============================
// INIT
// ==============================
//

document.addEventListener(
    "DOMContentLoaded",
    function () {

        iniciarMapa();
        carregarGeojson();

        document
    .getElementById("indicador")
    .addEventListener(
        "change",
        function (e) {

            indicadorAtual =
                e.target.value;

            atualizarMapa();

        }
    );

        document
    .getElementById("cidade")
    .addEventListener(
        "change",
        function () {

            mudarCidade();

        }
    );

       document
    .getElementById("classes")
    .addEventListener(
        "change",
        function (e) {

            numClasses =
                +e.target.value;

            atualizarMapa();

        }
    );

        document
    .getElementById("paleta")
    .addEventListener(
        "change",
        function (e) {

            paletaAtual =
                e.target.value;

            atualizarMapa();

        }
    );

        document
            .getElementById("baixarMapa")
            .addEventListener(
                "click",
                baixarMapaJPEG
            );

        document
    .getElementById("baixarPDF")
    .addEventListener(
        "click",
        baixarMapaPDF
    );


document
    .getElementById("eleicao")
    .addEventListener(
        "change",
        function(e) {

            eleicaoAtual =
                e.target.value;

            visualizacaoAtual =
                "indicador";

            document
                .getElementById(
                    "visualizacao"
                )
                .value =
                "indicador";

            indicadorAtual =
                null;

            carregarGeojson();

        }
    );


    document
    .getElementById("visualizacao")
    .addEventListener(
        "change",
        function(e) {

            visualizacaoAtual =
                e.target.value;

            indicadorAtual =
                null;

            carregarIndicadores();

            atualizarMapa();

        }
    );

    }
);

function obterValor(feature) {

    const props =
        feature.properties;

    if (visualizacaoAtual === "indicador") {

        return props[indicadorAtual];

    }

    if (visualizacaoAtual === "candidato") {

        return props[indicadorAtual];

    }

    if (visualizacaoAtual === "margem") {

        const primeiro =
            Number(props.mais_votado_percentual);

        const segundo =
            Number(props.segundo_mais_votado_percentual);

        if (
            isNaN(primeiro) ||
            isNaN(segundo)
        ) {
            return null;
        }

        return primeiro - segundo;

    }

    return null;

}

function prepararCategoriasMaisVotados() {

    categoriasMaisVotados = [];
    coresCategorias = {};

    if (!dadosGeo) return;

    dadosGeo.features.forEach(feature => {

        const numero =
            feature.properties.mais_votado_numero;

        if (
            numero !== null &&
            numero !== undefined &&
            numero !== ""
        ) {

            if (
                !categoriasMaisVotados.includes(
                    String(numero)
                )
            ) {

                categoriasMaisVotados.push(
                    String(numero)
                );

            }

        }

    });

    categoriasMaisVotados.sort();

    const cores =
        chroma
            .scale("Set2")
            .colors(categoriasMaisVotados.length);

    categoriasMaisVotados.forEach(
        (numero, i) => {

            coresCategorias[numero] =
                cores[i];

        }
    );

}

function obterCor(feature) {

    if (
        visualizacaoAtual === "mais_votado"
    ) {

        const numero =
            feature.properties.mais_votado_numero;

        if (
            numero === null ||
            numero === undefined ||
            numero === ""
        ) {
            return "#cccccc";
        }

        return (
            coresCategorias[
                String(numero)
            ] || "#cccccc"
        );

    }

    const valor =
        obterValor(feature);

    return getCor(valor);

}

function configurarFeature(
    feature,
    layer
) {

    const props =
        feature.properties;

    const numeroMaisVotado =
        props.mais_votado_numero;

    const nomeMaisVotado =
        props.mais_votado_nome;

    const percentualMaisVotado =
        props.mais_votado_percentual;

    const numeroSegundo =
        props.segundo_mais_votado_numero;

    const nomeSegundo =
        props.segundo_mais_votado_nome;

    const percentualSegundo =
        props.segundo_mais_votado_percentual;

    let popup = `
        <b>
            ${props.locais_agregados || "Local"}
        </b>
    `;

    // ==============================
    // VALOR DA VISUALIZAÇÃO
    // ==============================

    if (
        visualizacaoAtual === "indicador" ||
        visualizacaoAtual === "candidato" ||
        visualizacaoAtual === "margem"
    ) {

        const valor =
            obterValor(feature);

        let valorFormatado = "-";

        if (
            valor !== null &&
            valor !== undefined &&
            !isNaN(Number(valor))
        ) {

            valorFormatado =
                Number(valor).toFixed(2);

        }

        let tituloValor;

        if (
            visualizacaoAtual === "margem"
        ) {

            tituloValor =
                "Margem de vitória";

        }

        else {

            tituloValor =
                nomeIndicadorFormatado();

        }

        popup += `
            <br><br>

            <b>${tituloValor}</b>:
            ${valorFormatado}
        `;

    }

    // ==============================
    // RESULTADO DA VOTAÇÃO
    // ==============================

    popup += `

        <hr>

        <b>Mais votado</b><br>

        ${numeroMaisVotado || "-"}

        ${
            nomeMaisVotado
                ? " — " + nomeMaisVotado
                : ""
        }

        <br>

        ${
            percentualMaisVotado !== null &&
            percentualMaisVotado !== undefined
                ? Number(
                    percentualMaisVotado
                  ).toFixed(2) + "%"
                : ""
        }

        <br><br>

        <b>2º mais votado</b><br>

        ${numeroSegundo || "-"}

        ${
            nomeSegundo
                ? " — " + nomeSegundo
                : ""
        }

        <br>

        ${
            percentualSegundo !== null &&
            percentualSegundo !== undefined
                ? Number(
                    percentualSegundo
                  ).toFixed(2) + "%"
                : ""
        }

    `;

    layer.bindPopup(popup);

    // ==============================
    // RÓTULO NO MAPA
    // ==============================

    if (
        visualizacaoAtual === "mais_votado"
        &&
        numeroMaisVotado
    ) {

        layer.bindTooltip(
            String(numeroMaisVotado),
            {
                permanent: true,
                direction: "center",
                className:
                    "rotulo-votacao"
            }
        );

    }
    else {

        layer.unbindTooltip();

    }

}
