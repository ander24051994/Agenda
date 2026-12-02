const formulario = document.querySelector("#formulario");
const lista = document.querySelector("#lista-eventos");
const mensajeVacio = document.querySelector("#vacio");
const aviso = document.querySelector("#aviso");
const clave = "agenda-eventos";
const formatoFecha = new Intl.DateTimeFormat("es-PE", { dateStyle: "long" });

// Recupera los eventos guardados en este navegador.
function cargarEventos() {
  try {
    const guardado = JSON.parse(localStorage.getItem(clave));
    // La lista anterior se mostraba en orden cronológico.
    if (Array.isArray(guardado)) {
      return guardado.sort((a, b) =>
        (a.fecha ?? "9999").localeCompare(b.fecha ?? "9999") ||
        (a.hora ?? "").localeCompare(b.hora ?? "")
      );
    }
    return guardado?.eventos ?? [];
  } catch {
    return [];
  }
}

const eventos = cargarEventos();

// Comparte el guardado entre el formulario principal y la edición en la lista.
function guardarEventos(mensaje) {
  try {
    localStorage.setItem(clave, JSON.stringify({ eventos }));
    aviso.textContent = mensaje;
  } catch {
    aviso.textContent = mensaje + " El navegador no pudo guardar el cambio para la próxima visita.";
  }
}

function crearBoton(icono, etiqueta, tipo) {
  const boton = document.createElement("button");
  boton.type = tipo;
  boton.className = "boton-icono";
  boton.textContent = icono;
  boton.title = etiqueta;
  boton.setAttribute("aria-label", etiqueta);
  return boton;
}

function moverEvento(elemento, evento, destino) {
  const origen = eventos.indexOf(evento);
  if (origen === destino) return;

  eventos.splice(origen, 1);
  eventos.splice(destino, 0, evento);
  lista.insertBefore(elemento, lista.children[destino + (origen < destino ? 1 : 0)] ?? null);
  guardarEventos(`Evento movido a la posición ${destino + 1} de ${eventos.length}.`);
}

// El asa captura punteros de ratón, lápiz y pantalla táctil.
function crearAsa(elemento, evento) {
  const asa = crearBoton("⠿", `Mover ${evento.nombre} (flechas arriba y abajo)`, "button");
  asa.classList.add("asa-evento");

  function filaDestino(y) {
    return [...lista.children].find((fila) => {
      if (fila === elemento) return false;
      const rectangulo = fila.getBoundingClientRect();
      return y < rectangulo.top + rectangulo.height / 2;
    });
  }

  asa.addEventListener("pointerdown", (puntero) => {
    if (!puntero.isPrimary || puntero.button !== 0) return;
    asa.setPointerCapture(puntero.pointerId);
    elemento.classList.add("arrastrando");
  });

  asa.addEventListener("pointerup", (puntero) => {
    if (!asa.hasPointerCapture(puntero.pointerId)) return;
    const destino = filaDestino(puntero.clientY);
    const filas = [...lista.children].filter((fila) => fila !== elemento);
    moverEvento(elemento, evento, destino ? filas.indexOf(destino) : filas.length);
    asa.focus();
  });

  asa.addEventListener("lostpointercapture", () => elemento.classList.remove("arrastrando"));

  asa.addEventListener("keydown", (tecla) => {
    if (tecla.key !== "ArrowUp" && tecla.key !== "ArrowDown") return;
    tecla.preventDefault();
    const posicion = eventos.indexOf(evento);
    const destino = posicion + (tecla.key === "ArrowUp" ? -1 : 1);
    if (destino < 0 || destino >= eventos.length) return;
    moverEvento(elemento, evento, destino);
    asa.focus();
  });

  return asa;
}

// Reemplaza el contenido de la fila para editar el nombre en su sitio.
function editarEvento(elemento, evento) {
  const editor = document.createElement("form");
  editor.className = "fila-evento editor-evento";
  const campo = document.createElement("input");
  campo.value = evento.nombre;
  campo.maxLength = formulario.elements.nombre.maxLength;
  campo.required = true;
  campo.setAttribute("aria-label", "Nombre del evento");
  campo.addEventListener("input", () => campo.setCustomValidity(""));

  const guardar = crearBoton("💾", "Guardar evento", "submit");
  editor.append(campo, guardar);
  elemento.replaceChildren(editor);
  campo.focus();
  campo.select();

  editor.addEventListener("submit", (envio) => {
    envio.preventDefault();
    const nombre = campo.value.trim();
    if (!nombre) {
      campo.setCustomValidity("Escribe un nombre para el evento.");
      campo.reportValidity();
      return;
    }

    evento.nombre = nombre;
    guardarEventos("Evento actualizado.");
    mostrarEvento(elemento, evento).focus();
  });
}

function mostrarEvento(elemento, evento) {
  const fila = document.createElement("div");
  fila.className = "fila-evento";
  const detalles = document.createElement("div");
  const titulo = document.createElement("strong");
  titulo.textContent = evento.nombre;
  detalles.append(titulo);

  // Los eventos anteriores conservan su fecha y hora si estaban registradas.
  if (evento.fecha) {
    const fecha = document.createElement("time");
    fecha.dateTime = evento.hora ? `${evento.fecha}T${evento.hora}` : evento.fecha;
    fecha.textContent = formatoFecha.format(new Date(`${evento.fecha}T12:00:00`));
    if (evento.hora) fecha.textContent += ` · ${evento.hora}`;
    detalles.append(fecha);
  }

  const editar = crearBoton("✏️", `Editar ${evento.nombre}`, "button");
  editar.addEventListener("click", () => editarEvento(elemento, evento));
  const eliminar = crearBoton("🗑️", `Eliminar ${evento.nombre}`, "button");
  eliminar.addEventListener("click", () => eliminarEvento(elemento, evento));

  const acciones = document.createElement("div");
  acciones.className = "acciones-evento";
  acciones.append(editar, eliminar);
  fila.append(crearAsa(elemento, evento), detalles, acciones);
  elemento.replaceChildren(fila);
  return editar;
}

// Quita el evento de la lista y devuelve el foco a un control cercano.
function eliminarEvento(elemento, evento) {
  const filaVecina = elemento.nextElementSibling ?? elemento.previousElementSibling;
  eventos.splice(eventos.indexOf(evento), 1);
  elemento.remove();
  mensajeVacio.hidden = eventos.length > 0;
  guardarEventos("Evento eliminado.");
  (filaVecina?.querySelector("button") ?? formulario.elements.nombre).focus();
}

function agregarFila(evento) {
  const elemento = document.createElement("li");
  mostrarEvento(elemento, evento);
  lista.append(elemento);
  mensajeVacio.hidden = true;
}


// Agrega el evento sin recargar la página y guarda la lista.
formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const datos = new FormData(formulario);
  const nombre = datos.get("nombre").trim();

  if (!nombre) {
    aviso.textContent = "Escribe un nombre para el evento.";
    formulario.elements.nombre.focus();
    return;
  }

  const nuevoEvento = { nombre };
  eventos.push(nuevoEvento);
  agregarFila(nuevoEvento);
  formulario.reset();
  guardarEventos("Evento agregado.");

  formulario.elements.nombre.focus();
});

eventos.forEach(agregarFila);
