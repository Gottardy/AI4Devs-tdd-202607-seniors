const mockPrismaClient = {
    candidate: {
        create: jest.fn(),
        update: jest.fn()
    },
    education: {
        create: jest.fn(),
        update: jest.fn()
    },
    workExperience: {
        create: jest.fn(),
        update: jest.fn()
    },
    resume: {
        create: jest.fn()
    }
};

jest.mock('@prisma/client', () => {
    const actual = jest.requireActual('@prisma/client');
    return {
        ...actual,
        PrismaClient: jest.fn().mockImplementation(() => mockPrismaClient)
    };
});

const mockAddCandidate = jest.fn();

jest.mock('../presentation/controllers/candidateController', () => ({
    addCandidate: mockAddCandidate
}));

import express from 'express';
import request from 'supertest';
import { Prisma } from '@prisma/client';
import { addCandidate } from '../application/services/candidateService';
import { Candidate } from '../domain/models/Candidate';
import { Education } from '../domain/models/Education';
import { WorkExperience } from '../domain/models/WorkExperience';
import { Resume } from '../domain/models/Resume';
import * as validator from '../application/validator';
import candidateRoutes from '../routes/candidateRoutes';

// Suite única para la funcionalidad de insertar candidatos en base de datos.
// Cubre las 2 familias pedidas: recepción de los datos del formulario, y guardado en base de datos.

describe('Recepción de los datos del formulario', () => {
    describe('validateCandidateData', () => {
        const validData = {
            firstName: 'Ana',
            lastName: 'García',
            email: 'ana.garcia@example.com',
            phone: '612345678',
            address: 'Calle Falsa 123'
        };

        it('no lanza con datos válidos completos', () => {
            expect(() => validator.validateCandidateData(validData)).not.toThrow();
        });

        it('no valida nada si se provee un id (modo edición)', () => {
            expect(() => validator.validateCandidateData({ id: 1, firstName: '', email: 'invalido' })).not.toThrow();
        });

        describe('firstName / lastName', () => {
            it('lanza si el nombre está vacío o ausente', () => {
                expect(() => validator.validateCandidateData({ ...validData, firstName: '' })).toThrow('Invalid name');
                expect(() => validator.validateCandidateData({ ...validData, firstName: undefined })).toThrow('Invalid name');
            });

            it('lanza si el nombre tiene menos de 2 caracteres', () => {
                expect(() => validator.validateCandidateData({ ...validData, firstName: 'A' })).toThrow('Invalid name');
            });

            it('lanza si el nombre tiene más de 100 caracteres', () => {
                expect(() => validator.validateCandidateData({ ...validData, firstName: 'A'.repeat(101) })).toThrow('Invalid name');
            });

            it('lanza si el nombre tiene caracteres no permitidos', () => {
                expect(() => validator.validateCandidateData({ ...validData, firstName: 'Ana123' })).toThrow('Invalid name');
            });

            it('acepta nombres con tildes y ñ', () => {
                expect(() => validator.validateCandidateData({ ...validData, firstName: 'Ñoño Áéíóú' })).not.toThrow();
            });

            it('lanza si el apellido es inválido', () => {
                expect(() => validator.validateCandidateData({ ...validData, lastName: '' })).toThrow('Invalid name');
            });
        });

        describe('email', () => {
            it('lanza si el email está ausente', () => {
                expect(() => validator.validateCandidateData({ ...validData, email: undefined })).toThrow('Invalid email');
            });

            it('lanza si el email tiene formato inválido', () => {
                expect(() => validator.validateCandidateData({ ...validData, email: 'no-es-un-email' })).toThrow('Invalid email');
            });

            it('acepta un email válido', () => {
                expect(() => validator.validateCandidateData({ ...validData, email: 'valido@dominio.com' })).not.toThrow();
            });
        });

        describe('phone', () => {
            it('es opcional: no lanza si está ausente', () => {
                expect(() => validator.validateCandidateData({ ...validData, phone: undefined })).not.toThrow();
            });

            it('lanza si tiene formato inválido', () => {
                expect(() => validator.validateCandidateData({ ...validData, phone: '123456789' })).toThrow('Invalid phone');
            });

            it('acepta un teléfono válido que empieza en 6, 7 o 9 con 9 dígitos', () => {
                expect(() => validator.validateCandidateData({ ...validData, phone: '712345678' })).not.toThrow();
                expect(() => validator.validateCandidateData({ ...validData, phone: '912345678' })).not.toThrow();
            });
        });

        describe('address', () => {
            it('es opcional: no lanza si está ausente', () => {
                expect(() => validator.validateCandidateData({ ...validData, address: undefined })).not.toThrow();
            });

            it('lanza si supera los 100 caracteres', () => {
                expect(() => validator.validateCandidateData({ ...validData, address: 'A'.repeat(101) })).toThrow('Invalid address');
            });
        });

        describe('educations', () => {
            const validEducation = { institution: 'UNI', title: 'Ingeniería', startDate: '2015-01-01', endDate: '2019-01-01' };

            it('acepta una lista de educaciones válida', () => {
                expect(() => validator.validateCandidateData({ ...validData, educations: [validEducation] })).not.toThrow();
            });

            it('lanza si falta institution', () => {
                expect(() => validator.validateCandidateData({ ...validData, educations: [{ ...validEducation, institution: '' }] }))
                    .toThrow('Invalid institution');
            });

            it('lanza si falta title', () => {
                expect(() => validator.validateCandidateData({ ...validData, educations: [{ ...validEducation, title: '' }] }))
                    .toThrow('Invalid title');
            });

            it('lanza si startDate tiene formato inválido', () => {
                expect(() => validator.validateCandidateData({ ...validData, educations: [{ ...validEducation, startDate: '01-01-2015' }] }))
                    .toThrow('Invalid date');
            });

            it('lanza si endDate tiene formato inválido', () => {
                expect(() => validator.validateCandidateData({ ...validData, educations: [{ ...validEducation, endDate: '2019/01/01' }] }))
                    .toThrow('Invalid end date');
            });

            it('acepta educación sin endDate', () => {
                const { endDate, ...withoutEndDate } = validEducation;
                expect(() => validator.validateCandidateData({ ...validData, educations: [withoutEndDate] })).not.toThrow();
            });
        });

        describe('workExperiences', () => {
            const validExperience = { company: 'ACME', position: 'Dev', startDate: '2019-02-01', description: 'Desarrollo backend' };

            it('acepta una lista de experiencias válida', () => {
                expect(() => validator.validateCandidateData({ ...validData, workExperiences: [validExperience] })).not.toThrow();
            });

            it('lanza si falta company', () => {
                expect(() => validator.validateCandidateData({ ...validData, workExperiences: [{ ...validExperience, company: '' }] }))
                    .toThrow('Invalid company');
            });

            it('lanza si falta position', () => {
                expect(() => validator.validateCandidateData({ ...validData, workExperiences: [{ ...validExperience, position: '' }] }))
                    .toThrow('Invalid position');
            });

            it('lanza si description supera los 200 caracteres', () => {
                expect(() => validator.validateCandidateData({ ...validData, workExperiences: [{ ...validExperience, description: 'A'.repeat(201) }] }))
                    .toThrow('Invalid description');
            });

            it('lanza si startDate tiene formato inválido', () => {
                expect(() => validator.validateCandidateData({ ...validData, workExperiences: [{ ...validExperience, startDate: 'no-date' }] }))
                    .toThrow('Invalid date');
            });
        });

        describe('cv', () => {
            it('acepta un cv válido', () => {
                expect(() => validator.validateCandidateData({ ...validData, cv: { filePath: '/uploads/cv.pdf', fileType: 'application/pdf' } }))
                    .not.toThrow();
            });

            it('ignora un cv vacío ({})', () => {
                expect(() => validator.validateCandidateData({ ...validData, cv: {} })).not.toThrow();
            });

            it('lanza si falta filePath', () => {
                expect(() => validator.validateCandidateData({ ...validData, cv: { fileType: 'application/pdf' } })).toThrow('Invalid CV data');
            });

            it('lanza si falta fileType', () => {
                expect(() => validator.validateCandidateData({ ...validData, cv: { filePath: '/uploads/cv.pdf' } })).toThrow('Invalid CV data');
            });
        });
    });

    describe('POST /candidates', () => {
        const app = express();
        app.use(express.json());
        app.use('/candidates', candidateRoutes);

        afterEach(() => {
            jest.resetAllMocks();
        });

        describe('caso feliz', () => {
            it('responde 201 con el candidato creado cuando addCandidate resuelve', async () => {
                const createdCandidate = { id: 1, firstName: 'Ana', lastName: 'García', email: 'ana@example.com' };
                mockAddCandidate.mockResolvedValue(createdCandidate);

                const requestBody = { firstName: 'Ana', lastName: 'García', email: 'ana@example.com' };

                const response = await request(app).post('/candidates').send(requestBody);

                expect(response.status).toBe(201);
                expect(response.body).toEqual(createdCandidate);
                expect(mockAddCandidate).toHaveBeenCalledTimes(1);
                expect(mockAddCandidate).toHaveBeenCalledWith(requestBody);
            });
        });

        describe('casos de error', () => {
            it('responde 400 con el mensaje del error cuando addCandidate rechaza con un Error', async () => {
                mockAddCandidate.mockRejectedValue(new Error('Invalid email'));

                const requestBody = { email: 'invalido' };
                const response = await request(app).post('/candidates').send(requestBody);

                expect(response.status).toBe(400);
                expect(response.body).toEqual({ message: 'Invalid email' });
                expect(mockAddCandidate).toHaveBeenCalledTimes(1);
                expect(mockAddCandidate).toHaveBeenCalledWith(requestBody);
            });

            it('responde 500 con un mensaje genérico cuando addCandidate rechaza con algo que no es un Error', async () => {
                mockAddCandidate.mockRejectedValue('boom');

                const requestBody = {};
                const response = await request(app).post('/candidates').send(requestBody);

                expect(response.status).toBe(500);
                expect(response.body).toEqual({ message: 'An unexpected error occurred' });
                expect(mockAddCandidate).toHaveBeenCalledTimes(1);
                expect(mockAddCandidate).toHaveBeenCalledWith(requestBody);
            });
        });
    });
});

describe('Guardado en base de datos', () => {
    describe('addCandidate (orquestación)', () => {
        const validCandidateData = {
            firstName: 'Ana',
            lastName: 'García',
            email: 'ana.garcia@example.com',
            phone: '612345678',
            address: 'Calle Falsa 123'
        };

        const savedCandidate = { id: 10, ...validCandidateData };

        beforeEach(() => {
            jest.spyOn(validator, 'validateCandidateData').mockImplementation(() => undefined);
            jest.spyOn(Candidate.prototype, 'save').mockResolvedValue(savedCandidate as any);
            jest.spyOn(Education.prototype, 'save').mockResolvedValue({ id: 1 } as any);
            jest.spyOn(WorkExperience.prototype, 'save').mockResolvedValue({ id: 1 } as any);
            jest.spyOn(Resume.prototype, 'save').mockResolvedValue({ id: 1 } as any);
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        describe('caso feliz', () => {
            it('guarda un candidato válido sin educación, experiencia ni cv', async () => {
                const result = await addCandidate(validCandidateData);

                expect(validator.validateCandidateData).toHaveBeenCalledWith(validCandidateData);
                expect(Candidate.prototype.save).toHaveBeenCalledTimes(1);
                expect(Education.prototype.save).not.toHaveBeenCalled();
                expect(WorkExperience.prototype.save).not.toHaveBeenCalled();
                expect(Resume.prototype.save).not.toHaveBeenCalled();
                expect(result).toEqual(savedCandidate);
            });

            it('guarda educación, experiencia laboral y cv asociados al id del candidato creado', async () => {
                let educationCandidateId: number | undefined;
                let experienceCandidateId: number | undefined;
                let resumeCandidateId: number | undefined;

                jest.spyOn(Education.prototype, 'save').mockImplementation(function (this: Education) {
                    educationCandidateId = this.candidateId;
                    return Promise.resolve({ id: 1 } as any);
                });
                jest.spyOn(WorkExperience.prototype, 'save').mockImplementation(function (this: WorkExperience) {
                    experienceCandidateId = this.candidateId;
                    return Promise.resolve({ id: 1 } as any);
                });
                jest.spyOn(Resume.prototype, 'save').mockImplementation(function (this: Resume) {
                    resumeCandidateId = this.candidateId;
                    return Promise.resolve({} as any);
                });

                const candidateData = {
                    ...validCandidateData,
                    educations: [{ institution: 'UNI', title: 'Ingeniería', startDate: '2015-01-01', endDate: '2019-01-01' }],
                    workExperiences: [{ company: 'ACME', position: 'Dev', startDate: '2019-02-01' }],
                    cv: { filePath: '/uploads/cv.pdf', fileType: 'application/pdf' }
                };

                await addCandidate(candidateData);

                expect(educationCandidateId).toBe(savedCandidate.id);
                expect(experienceCandidateId).toBe(savedCandidate.id);
                expect(resumeCandidateId).toBe(savedCandidate.id);
            });
        });

        describe('casos de error', () => {
            it('propaga un error de validación envuelto en un nuevo Error', async () => {
                jest.spyOn(validator, 'validateCandidateData').mockImplementation(() => {
                    throw new Error('Invalid email');
                });

                await expect(addCandidate({ ...validCandidateData, email: 'invalido' }))
                    .rejects.toThrow('Invalid email');

                expect(Candidate.prototype.save).not.toHaveBeenCalled();
            });

            it('convierte el error de email duplicado (P2002) en un mensaje legible', async () => {
                jest.spyOn(Candidate.prototype, 'save').mockRejectedValue({ code: 'P2002' });

                await expect(addCandidate(validCandidateData))
                    .rejects.toThrow('The email already exists in the database');
            });

            it('propaga sin modificar cualquier otro error inesperado al guardar el candidato', async () => {
                const dbError = new Error('Database connection lost');
                jest.spyOn(Candidate.prototype, 'save').mockRejectedValue(dbError);

                await expect(addCandidate(validCandidateData)).rejects.toBe(dbError);
            });
        });
    });

    describe('Candidate.save', () => {
        afterEach(() => {
            jest.resetAllMocks();
        });

        describe('creación (sin id)', () => {
            it('llama a prisma.candidate.create con los campos básicos, sin relaciones vacías', async () => {
                mockPrismaClient.candidate.create.mockResolvedValue({ id: 1 });

                const candidate = new Candidate({
                    firstName: 'Ana',
                    lastName: 'García',
                    email: 'ana@example.com'
                });

                await candidate.save();

                expect(mockPrismaClient.candidate.create).toHaveBeenCalledWith({
                    data: {
                        firstName: 'Ana',
                        lastName: 'García',
                        email: 'ana@example.com'
                    }
                });
            });

            it('incluye educations/workExperiences/resumes solo cuando tienen elementos', async () => {
                mockPrismaClient.candidate.create.mockResolvedValue({ id: 1 });

                const candidate = new Candidate({
                    firstName: 'Ana',
                    lastName: 'García',
                    email: 'ana@example.com',
                    education: [{ institution: 'UNI', title: 'Ingeniería', startDate: new Date('2015-01-01'), endDate: new Date('2019-01-01') }],
                    workExperience: [{ company: 'ACME', position: 'Dev', description: 'Backend', startDate: new Date('2019-02-01'), endDate: undefined }],
                    resumes: [{ filePath: '/uploads/cv.pdf', fileType: 'application/pdf' }]
                });

                await candidate.save();

                const payload = mockPrismaClient.candidate.create.mock.calls[0][0].data;
                expect(payload.educations).toEqual({
                    create: [{ institution: 'UNI', title: 'Ingeniería', startDate: new Date('2015-01-01'), endDate: new Date('2019-01-01') }]
                });
                expect(payload.workExperiences).toEqual({
                    create: [{ company: 'ACME', position: 'Dev', description: 'Backend', startDate: new Date('2019-02-01'), endDate: undefined }]
                });
                expect(payload.resumes).toEqual({
                    create: [{ filePath: '/uploads/cv.pdf', fileType: 'application/pdf' }]
                });
            });

            it('retorna el resultado de prisma.candidate.create', async () => {
                const created = { id: 5, firstName: 'Ana' };
                mockPrismaClient.candidate.create.mockResolvedValue(created);

                const candidate = new Candidate({ firstName: 'Ana', lastName: 'García', email: 'ana@example.com' });
                const result = await candidate.save();

                expect(result).toBe(created);
            });

            it('traduce PrismaClientInitializationError en un mensaje legible', async () => {
                const initError = Object.create(Prisma.PrismaClientInitializationError.prototype);
                mockPrismaClient.candidate.create.mockRejectedValue(initError);

                const candidate = new Candidate({ firstName: 'Ana', lastName: 'García', email: 'ana@example.com' });

                await expect(candidate.save()).rejects.toThrow('No se pudo conectar con la base de datos');
            });

            it('relanza cualquier otro error sin modificar', async () => {
                const genericError = new Error('unexpected failure');
                mockPrismaClient.candidate.create.mockRejectedValue(genericError);

                const candidate = new Candidate({ firstName: 'Ana', lastName: 'García', email: 'ana@example.com' });

                await expect(candidate.save()).rejects.toBe(genericError);
            });
        });

        describe('actualización (con id)', () => {
            it('llama a prisma.candidate.update con el where correcto', async () => {
                mockPrismaClient.candidate.update.mockResolvedValue({ id: 7 });

                const candidate = new Candidate({ id: 7, firstName: 'Ana', lastName: 'García', email: 'ana@example.com' });
                await candidate.save();

                expect(mockPrismaClient.candidate.update).toHaveBeenCalledWith({
                    where: { id: 7 },
                    data: { firstName: 'Ana', lastName: 'García', email: 'ana@example.com' }
                });
            });

            it('traduce PrismaClientInitializationError en un mensaje legible', async () => {
                const initError = Object.create(Prisma.PrismaClientInitializationError.prototype);
                mockPrismaClient.candidate.update.mockRejectedValue(initError);

                const candidate = new Candidate({ id: 7, firstName: 'Ana', lastName: 'García', email: 'ana@example.com' });

                await expect(candidate.save()).rejects.toThrow('No se pudo conectar con la base de datos');
            });

            it('traduce el código P2025 (registro no encontrado) en un mensaje legible', async () => {
                mockPrismaClient.candidate.update.mockRejectedValue({ code: 'P2025' });

                const candidate = new Candidate({ id: 999, firstName: 'Ana', lastName: 'García', email: 'ana@example.com' });

                await expect(candidate.save()).rejects.toThrow('No se pudo encontrar el registro del candidato');
            });

            it('relanza cualquier otro error sin modificar', async () => {
                const genericError = new Error('unexpected failure');
                mockPrismaClient.candidate.update.mockRejectedValue(genericError);

                const candidate = new Candidate({ id: 7, firstName: 'Ana', lastName: 'García', email: 'ana@example.com' });

                await expect(candidate.save()).rejects.toBe(genericError);
            });
        });
    });

    describe('Education.save', () => {
        afterEach(() => {
            jest.resetAllMocks();
        });

        describe('creación (sin id)', () => {
            it('crea vía prisma.education.create', async () => {
                mockPrismaClient.education.create.mockResolvedValue({ id: 1 });

                const education = new Education({
                    institution: 'UNI',
                    title: 'Ingeniería',
                    startDate: '2015-01-01',
                    endDate: '2019-01-01',
                    candidateId: 10
                });

                const result = await education.save();

                expect(mockPrismaClient.education.create).toHaveBeenCalledWith({
                    data: {
                        institution: 'UNI',
                        title: 'Ingeniería',
                        startDate: new Date('2015-01-01'),
                        endDate: new Date('2019-01-01'),
                        candidateId: 10
                    }
                });
                expect(result).toEqual({ id: 1 });
            });

            it('no incluye candidateId si no está definido', async () => {
                mockPrismaClient.education.create.mockResolvedValue({ id: 1 });

                const education = new Education({ institution: 'UNI', title: 'Ingeniería', startDate: '2015-01-01' });
                await education.save();

                const payload = mockPrismaClient.education.create.mock.calls[0][0].data;
                expect(payload).not.toHaveProperty('candidateId');
            });
        });

        describe('actualización (con id)', () => {
            it('actualiza vía prisma.education.update', async () => {
                mockPrismaClient.education.update.mockResolvedValue({ id: 3 });

                const education = new Education({ id: 3, institution: 'UNI', title: 'Ingeniería', startDate: '2015-01-01', candidateId: 10 });
                await education.save();

                expect(mockPrismaClient.education.update).toHaveBeenCalledWith({
                    where: { id: 3 },
                    data: {
                        institution: 'UNI',
                        title: 'Ingeniería',
                        startDate: new Date('2015-01-01'),
                        endDate: undefined,
                        candidateId: 10
                    }
                });
            });
        });
    });

    describe('WorkExperience.save', () => {
        afterEach(() => {
            jest.resetAllMocks();
        });

        describe('creación (sin id)', () => {
            it('crea vía prisma.workExperience.create', async () => {
                mockPrismaClient.workExperience.create.mockResolvedValue({ id: 1 });

                const experience = new WorkExperience({
                    company: 'ACME',
                    position: 'Dev',
                    description: 'Backend',
                    startDate: '2019-02-01',
                    candidateId: 10
                });

                const result = await experience.save();

                expect(mockPrismaClient.workExperience.create).toHaveBeenCalledWith({
                    data: {
                        company: 'ACME',
                        position: 'Dev',
                        description: 'Backend',
                        startDate: new Date('2019-02-01'),
                        endDate: undefined,
                        candidateId: 10
                    }
                });
                expect(result).toEqual({ id: 1 });
            });

            it('no incluye candidateId si no está definido', async () => {
                mockPrismaClient.workExperience.create.mockResolvedValue({ id: 1 });

                const experience = new WorkExperience({ company: 'ACME', position: 'Dev', startDate: '2019-02-01' });
                await experience.save();

                const payload = mockPrismaClient.workExperience.create.mock.calls[0][0].data;
                expect(payload).not.toHaveProperty('candidateId');
            });
        });

        describe('actualización (con id)', () => {
            it('actualiza vía prisma.workExperience.update', async () => {
                mockPrismaClient.workExperience.update.mockResolvedValue({ id: 3 });

                const experience = new WorkExperience({ id: 3, company: 'ACME', position: 'Dev', startDate: '2019-02-01', candidateId: 10 });
                await experience.save();

                expect(mockPrismaClient.workExperience.update).toHaveBeenCalledWith({
                    where: { id: 3 },
                    data: {
                        company: 'ACME',
                        position: 'Dev',
                        description: undefined,
                        startDate: new Date('2019-02-01'),
                        endDate: undefined,
                        candidateId: 10
                    }
                });
            });
        });
    });

    describe('Resume.save', () => {
        afterEach(() => {
            jest.resetAllMocks();
        });

        describe('creación (sin id)', () => {
            it('crea vía prisma.resume.create', async () => {
                mockPrismaClient.resume.create.mockResolvedValue({
                    id: 1,
                    candidateId: 10,
                    filePath: '/uploads/cv.pdf',
                    fileType: 'application/pdf',
                    uploadDate: new Date('2024-01-01')
                });

                const resume = new Resume({ candidateId: 10, filePath: '/uploads/cv.pdf', fileType: 'application/pdf' });
                const result = await resume.save();

                expect(mockPrismaClient.resume.create).toHaveBeenCalledWith({
                    data: {
                        candidateId: 10,
                        filePath: '/uploads/cv.pdf',
                        fileType: 'application/pdf',
                        uploadDate: expect.any(Date)
                    }
                });
                expect(result).toBeInstanceOf(Resume);
                expect(result.id).toBe(1);
            });
        });

        describe('actualización (con id)', () => {
            it('rechaza porque no se permite actualizar un currículum existente', async () => {
                const resume = new Resume({ id: 5, candidateId: 10, filePath: '/uploads/cv.pdf', fileType: 'application/pdf' });

                await expect(resume.save()).rejects.toThrow('No se permite la actualización de un currículum existente.');
                expect(mockPrismaClient.resume.create).not.toHaveBeenCalled();
            });
        });
    });
});
