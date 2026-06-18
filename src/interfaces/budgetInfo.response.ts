export interface BudgetInfoResponse {
    presupuestoAsignado: PresupuestoAsignado[];
    trasladoFondos:      TrasladoFondo[];
    estadoRequisiciones: EstadoRequisiciones[];
    categoriaGastos:     CategoriaGasto[];
    estadoVales:         EstadoVale[];
    estadoViaticos:      EstadoViatico[];
    compromisosPresupuestarios: CompromisosPresupuestarios[];
}

export interface CategoriaGasto {
    numero_gasto: string;
    tipo_gasto:   string;
}


export interface EstadoRequisiciones {
    estado_pedido:  string;
    estado_general: string;
    codificado: boolean;
}

export interface EstadoVale {
    estado_vale:      string;
    estado_general: string;
}

export interface EstadoViatico {
    estado_viatico: string;
    estado_general: string;
}

export interface PresupuestoAsignado {
    año: number;
    presupuesto: string;
    documento: string;
    fecha: string;
  }
  
  export interface TrasladoFondo {
    traslado: string;
    fecha: string;
    monto: number;
    descripcion: string;
  }

  export interface CompromisosPresupuestarios {
    anio: number;
    compromiso: string;
    monto: number;
  }