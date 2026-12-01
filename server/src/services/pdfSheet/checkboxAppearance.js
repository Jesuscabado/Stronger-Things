import { drawEllipse, rgb } from "pdf-lib";

/**
 * Apariencia de las casillas: un punto relleno cuando están marcadas y nada
 * cuando no, para respetar los círculos ya impresos en la hoja. La apariencia
 * por defecto de pdf-lib dibuja un cuadrado con borde negro.
 */
export const dotAppearance = (_checkBox, widget) => {
    const { width, height } = widget.getRectangle();
    const dot = drawEllipse({
        x: width / 2,
        y: height / 2,
        xScale: width * 0.3,
        yScale: height * 0.3,
        color: rgb(0.08, 0.06, 0.05),
        borderColor: undefined,
        borderWidth: 0
    });
    return { normal: { on: dot, off: [] }, down: { on: dot, off: [] } };
};
