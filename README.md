# C++ Practice Judge — Estructuras de datos (ds-v13)

Plataforma de práctica de algoritmos en **C++17** con editor Monaco, compilación real mediante `g++`, casos visibles y ocultos, y progreso local por ejercicio. Esta versión sustituye el catálogo anterior por 18 problemas.

## Problemas incluidos

| # | Método | Categoría |
|---|---|---|
| 1 | `preorder` | BST |
| 2 | `inorder` | BST |
| 3 | `postorder` | BST |
| 4 | `levelByLevel` | BST |
| 5 | `height` | BST |
| 6 | `ancestors` | BST |
| 7 | `whatlevelamI` | BST |
| 8 | `heapify` | Heap |
| 9 | `DFS` | Grafos |
| 10 | `BFS` | Grafos |
| 11 | `isTree` | Grafos |
| 12 | `topologicalSort` | Grafos |
| 13 | `bipartiteGraph` | Grafos |
| 14 | `containsDuplicate` | HashSet |
| 15 | `intersection` | HashSet |
| 16 | `missingNumber` | HashSet |
| 17 | `countFrequency` | HashMap |
| 18 | `twoSum` | HashMap |

Hay 121 casos de prueba en total. Cada problema incluye enunciado, restricciones, ejemplos, plantilla de código y casos visibles y ocultos. **Ejecutar** evalúa todos los casos visibles; **Enviar** evalúa todos los casos del ejercicio. El juez compara respuestas impresas ignorando diferencias de espacios y saltos de línea. Para `heapify`, verifica tanto la propiedad de max-heap como la conservación del multiconjunto de entrada. Para `topologicalSort`, verifica que cada vértice aparezca exactamente una vez y que se respete cada arco. `intersection` y `twoSum` aceptan cualquier orden válido; `countFrequency` serializa el mapa por clave para comparar sin depender del orden de iteración.

### Convenciones de los ejercicios

- Para BST, el juez proporciona `Nodo` (`dato`, `izquierdo`, `derecho`), construye el árbol y llama a los métodos de `class Solution` pasando `Nodo* raiz` como primer parámetro. La definición de `Nodo` aparece como comentario en cada plantilla; no la declares de nuevo. No necesitas implementar `main()`, constructores ni inserción. La raíz tiene nivel 0 y la altura de un árbol vacío es -1. Los arreglos que describen un BST representan el orden de inserción, no un recorrido.
- Los 18 problemas utilizan métodos públicos de `class Solution`. No escribas `main()`: el juez lo genera. Los headers STL requeridos están incluidos.
- Los grafos son dirigidos con vértices numerados desde 0. DFS recorre vecinos en orden creciente; BFS conserva el orden de cada lista. `isTree` considera árboles dirigidos con una raíz, y `bipartiteGraph` ignora la orientación de los arcos. Se admite el caso de un solo vértice sin arcos.
- Las complejidades y las estructuras exigidas forman parte de los requisitos didácticos. El juez verifica resultados y aplica límites de tiempo, pero no demuestra formalmente la complejidad ni comprueba de forma estática que se utilice una estructura específica o que no se invoquen funciones prohibidas. Es necesaria la revisión del código para esos criterios.
- Los cuatro recorridos independientes usan identificadores y claves de `localStorage` nuevos (ds-v12); el código anterior de `visit` no se borra, pero no se muestra ni se marca automáticamente como resuelto en los nuevos ejercicios. Los otros 14 ejercicios conservan sus claves de código y progreso.

## Ejecutar localmente

Requisitos: Node.js 20 o posterior y `g++`.

```bash
npm install
npm start
```

Abre `http://localhost:10000`. El puerto puede configurarse mediante `PORT`.

## Desplegar en Render

Si ya tienes este proyecto conectado a Render, sustituye los archivos del repositorio por los del ZIP (conservando la carpeta `.git`), haz commit y push. Render puede reconstruir el servicio con su configuración existente.

Para un despliegue nuevo, sube el proyecto a GitHub y conecta el repositorio mediante un **Blueprint** (`render.yaml`) o un **Web Service** con runtime Docker. El `Dockerfile` instala `g++`, instala las dependencias de Node y precompila `judge_pch.hpp` durante la construcción. El servidor escucha en `0.0.0.0` y respeta `PORT`.

### Verificación y diagnóstico

- `GET /api/health` debe indicar `ok: true`, `version: "ds-v13"`, `standard: "C++17"` y `problems: 18`.
- `GET /api/diagnostics/compiler` verifica la disponibilidad del compilador y una compilación mínima. En Docker, `pchExists` debe ser `true`.
- Los logs de Render registran las peticiones de API y las etapas de compilación y ejecución.
- Límites existentes: 45 segundos de compilación, 3.5 segundos por caso, 55 segundos globales del servidor y 60 segundos para peticiones POST del navegador. El límite de concurrencia predeterminado es un envío.

## Estructura

```text
cpp-practice-main/
├── Dockerfile
├── render.yaml
├── package.json
├── README.md
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── src/
    ├── server.js
    ├── judge.js
    ├── judge_pch.hpp
    └── problems.json
```

## Seguridad importante

El runner original ejecuta código C++ enviado por los usuarios como el mismo usuario no privilegiado que ejecuta el servicio dentro del contenedor. Tiene límites de tiempo, tamaño de salida del proceso y concurrencia, pero **no es un sandbox de seguridad fuerte**, ni garantiza límites efectivos de memoria, acceso a archivos o red. No despliegues este runner como servicio público para usuarios no confiables sin aislar la ejecución de código con infraestructura dedicada (por ejemplo, Judge0 o nsjail), y evita guardar secretos en el contenedor. Los casos ocultos no se envían por la API pública, pero el aislamiento del runner es necesario para protegerlos ante código arbitrario.

### Corrección de interfaz (ds-v13)

Se desactiva `automaticLayout` de Monaco y se programa el ajuste de tamaño con `requestAnimationFrame`, únicamente cuando cambian las dimensiones. Se estabiliza la cuadrícula de la consola y se excluyen del manejador global los dos avisos conocidos de ResizeObserver, sin ocultar errores reales del juez. Los 18 ejercicios, sus 121 pruebas y las claves de almacenamiento local permanecen sin cambios.
