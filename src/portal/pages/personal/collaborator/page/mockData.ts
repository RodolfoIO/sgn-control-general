import type { Collaborator } from './types';

export const collaborators: Collaborator[] = [
  {
    id: '1',
    name: 'Ana García López',
    role: 'Desarrolladora Senior',
    department: 'Ingeniería',
    photoUrl: '/assets/images/default.svg',
    personal: {
      fullName: 'Ana García López',
      birthDate: '1990-03-15',
      gender: 'Femenino',
      nationalId: 'GALA900315MDFZPN01',
      nationality: 'Mexicana',
      maritalStatus: 'Casada',
    },
    contact: {
      email: 'ana.garcia@empresa.com',
      phone: '+52 55 1234 5678',
      address: 'Calle Robles 45, Col. Lomas',
      city: 'Ciudad de México',
      state: 'CDMX',
    },
    education: [
      { id: 'e1', institution: 'UNAM', degree: 'Licenciatura', field: 'Ingeniería en Computación', startYear: 2008, endYear: 2012 },
      { id: 'e2', institution: 'IPN', degree: 'Maestría', field: 'Ciencias de la Computación', startYear: 2013, endYear: 2015 },
    ],
    workHistory: [
      { id: 'w1', company: 'TechSoft SA', role: 'Desarrolladora Jr', startDate: '2012-06-01', endDate: '2016-08-31', description: 'Desarrollo de aplicaciones web en React y Node.js.' },
      { id: 'w2', company: 'Empresa Actual', role: 'Desarrolladora Senior', startDate: '2016-09-01', endDate: null, description: 'Liderazgo de equipo front-end y arquitectura de soluciones.' },
    ],
    emergencyContacts: [
      { id: 'ec1', name: 'Carlos García', relationship: 'Esposo', phone: '+52 55 9876 5432' },
      { id: 'ec2', name: 'Martha López', relationship: 'Madre', phone: '+52 55 1111 2222' },
    ],
    familyMembers: [
      { id: 'fm1', name: 'Carlos García Ruiz', relationship: 'Esposo', birthDate: '1988-07-20', dependent: false },
      { id: 'fm2', name: 'Sofía García López', relationship: 'Hija', birthDate: '2018-11-05', dependent: true },
    ],
    vacations: [
      { id: 'v1', startDate: '2024-01-15', endDate: '2024-01-26', days: 10, status: 'Approved', notes: 'Vacaciones de invierno' },
      { id: 'v2', startDate: '2024-07-01', endDate: '2024-07-12', days: 10, status: 'Pending', notes: 'Verano familiar' },
    ],
    justifications: [
      { id: 'j1', date: '2024-03-10', type: 'Late', reason: 'Problemas de tráfico en autopista', status: 'Approved' },
      { id: 'j2', date: '2024-05-22', type: 'Absent', reason: 'Cita médica urgente', status: 'Approved' },
    ],
  },
  {
    id: '2',
    name: 'Roberto Martínez Soto',
    role: 'Analista de RR.HH.',
    department: 'Recursos Humanos',
    photoUrl: '/assets/images/default.svg',
    personal: {
      fullName: 'Roberto Martínez Soto',
      birthDate: '1985-11-22',
      gender: 'Masculino',
      nationalId: 'MASR851122HDFZTN02',
      nationality: 'Mexicano',
      maritalStatus: 'Soltero',
    },
    contact: {
      email: 'roberto.martinez@empresa.com',
      phone: '+52 55 2345 6789',
      address: 'Av. Insurgentes 321, Depto 4B',
      city: 'Ciudad de México',
      state: 'CDMX',
    },
    education: [
      { id: 'e3', institution: 'UAM', degree: 'Licenciatura', field: 'Administración de Empresas', startYear: 2003, endYear: 2007 },
    ],
    workHistory: [
      { id: 'w3', company: 'ConsultRH', role: 'Asistente de RR.HH.', startDate: '2007-03-01', endDate: '2012-12-31', description: 'Reclutamiento y selección de personal.' },
      { id: 'w4', company: 'Empresa Actual', role: 'Analista de RR.HH.', startDate: '2013-01-15', endDate: null, description: 'Gestión de nóminas, prestaciones y contrataciones.' },
    ],
    emergencyContacts: [
      { id: 'ec3', name: 'Lucia Soto', relationship: 'Madre', phone: '+52 55 3333 4444' },
    ],
    familyMembers: [
      { id: 'fm3', name: 'Lucia Soto de Martínez', relationship: 'Madre', birthDate: '1960-04-10', dependent: false },
    ],
    vacations: [
      { id: 'v3', startDate: '2024-04-10', endDate: '2024-04-19', days: 8, status: 'Approved', notes: 'Semana santa' },
    ],
    justifications: [
      { id: 'j3', date: '2024-06-05', type: 'Late', reason: 'Falla en el transporte público', status: 'Pending' },
    ],
  },
  {
    id: '3',
    name: 'Laura Mendoza Ríos',
    role: 'Diseñadora UX/UI',
    department: 'Diseño',
    photoUrl: '/assets/images/default.svg',
    personal: {
      fullName: 'Laura Mendoza Ríos',
      birthDate: '1993-06-08',
      gender: 'Femenino',
      nationalId: 'MERL930608MDFZNS03',
      nationality: 'Mexicana',
      maritalStatus: 'Unión Libre',
    },
    contact: {
      email: 'laura.mendoza@empresa.com',
      phone: '+52 55 3456 7890',
      address: 'Calle Madero 12, Col. Centro',
      city: 'Guadalajara',
      state: 'Jalisco',
    },
    education: [
      { id: 'e4', institution: 'ITESO', degree: 'Licenciatura', field: 'Diseño Gráfico', startYear: 2011, endYear: 2015 },
      { id: 'e5', institution: 'Coursera / Google', degree: 'Certificado', field: 'UX Design Professional', startYear: 2019, endYear: 2020 },
    ],
    workHistory: [
      { id: 'w5', company: 'CreativeStudio', role: 'Diseñadora Jr', startDate: '2015-09-01', endDate: '2019-05-31', description: 'Diseño de identidades visuales y materiales de marketing.' },
      { id: 'w6', company: 'Empresa Actual', role: 'Diseñadora UX/UI', startDate: '2019-06-01', endDate: null, description: 'Investigación de usuarios, wireframes, prototipos y sistemas de diseño.' },
    ],
    emergencyContacts: [
      { id: 'ec4', name: 'Diego Ríos', relationship: 'Pareja', phone: '+52 33 5555 6666' },
      { id: 'ec5', name: 'Carmen Mendoza', relationship: 'Madre', phone: '+52 33 7777 8888' },
    ],
    familyMembers: [
      { id: 'fm4', name: 'Diego Ríos Cruz', relationship: 'Pareja', birthDate: '1991-09-14', dependent: false },
      { id: 'fm5', name: 'Tomás Ríos Mendoza', relationship: 'Hijo', birthDate: '2021-03-22', dependent: true },
    ],
    vacations: [
      { id: 'v4', startDate: '2024-12-20', endDate: '2025-01-03', days: 12, status: 'Approved', notes: 'Navidad y Año Nuevo' },
      { id: 'v5', startDate: '2024-08-05', endDate: '2024-08-09', days: 5, status: 'Rejected', notes: 'Viaje familiar' },
    ],
    justifications: [],
  },
  {
    id: '4',
    name: 'Miguel Ángel Torres',
    role: 'Gerente de Ventas',
    department: 'Comercial',
    photoUrl: '/assets/images/default.svg',
    personal: {
      fullName: 'Miguel Ángel Torres Vega',
      birthDate: '1980-09-30',
      gender: 'Masculino',
      nationalId: 'TOVM800930HDFZRG04',
      nationality: 'Mexicano',
      maritalStatus: 'Divorciado',
    },
    contact: {
      email: 'miguel.torres@empresa.com',
      phone: '+52 55 4567 8901',
      address: 'Blvd. Kukulcán Km 12, Zona H',
      city: 'Cancún',
      state: 'Quintana Roo',
    },
    education: [
      { id: 'e6', institution: 'Tec de Monterrey', degree: 'Licenciatura', field: 'Mercadotecnia', startYear: 1998, endYear: 2002 },
      { id: 'e7', institution: 'EGADE Business School', degree: 'MBA', field: 'Dirección de Negocios', startYear: 2005, endYear: 2007 },
    ],
    workHistory: [
      { id: 'w7', company: 'VentaMax', role: 'Ejecutivo de Ventas', startDate: '2002-08-01', endDate: '2010-03-31', description: 'Captación y fidelización de clientes corporativos.' },
      { id: 'w8', company: 'GlobalSales', role: 'Jefe de Ventas Regional', startDate: '2010-04-01', endDate: '2017-12-31', description: 'Dirección de equipo de 20 vendedores en zona sureste.' },
      { id: 'w9', company: 'Empresa Actual', role: 'Gerente de Ventas', startDate: '2018-01-15', endDate: null, description: 'Estrategia comercial, objetivos trimestrales y expansión de cartera.' },
    ],
    emergencyContacts: [
      { id: 'ec6', name: 'Rosa Torres', relationship: 'Hermana', phone: '+52 55 9999 0000' },
    ],
    familyMembers: [
      { id: 'fm6', name: 'Andrés Torres Pérez', relationship: 'Hijo', birthDate: '2005-12-01', dependent: true },
      { id: 'fm7', name: 'Valeria Torres Pérez', relationship: 'Hija', birthDate: '2008-04-15', dependent: true },
    ],
    vacations: [
      { id: 'v6', startDate: '2024-02-12', endDate: '2024-02-23', days: 10, status: 'Approved', notes: '' },
    ],
    justifications: [
      { id: 'j4', date: '2024-04-01', type: 'Absent', reason: 'Emergencia familiar', status: 'Approved' },
      { id: 'j5', date: '2024-09-18', type: 'Late', reason: 'Vuelo retrasado por regreso de viaje de negocios', status: 'Approved' },
    ],
  },
];
