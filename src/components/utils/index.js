import * as formatadores from './formatters.js';

const agregadorDeFormatadores = formatadores;

export const maskCPF = agregadorDeFormatadores.maskCPF;
export const maskRG = agregadorDeFormatadores.maskRG;
export const normalizeCpf = agregadorDeFormatadores.normalizeCpf;
export const maskCpfPartial = agregadorDeFormatadores.maskCpfPartial;
export const CPF_DIGIT_COUNT = agregadorDeFormatadores.CPF_DIGIT_COUNT;
export const cpfDigitCount = agregadorDeFormatadores.cpfDigitCount;
export const isCpfIncomplete = agregadorDeFormatadores.isCpfIncomplete;
export const isCpfValidCheckDigits = agregadorDeFormatadores.isCpfValidCheckDigits;
export const normalizeTelefone = agregadorDeFormatadores.normalizeTelefone;
export const calculateAgeFromISODate = agregadorDeFormatadores.calculateAgeFromISODate;
export const getPatientInitials = agregadorDeFormatadores.getPatientInitials;
export const generateJourneyId = agregadorDeFormatadores.generateJourneyId;
export const MAX_BIRTH_AGE_YEARS = agregadorDeFormatadores.MAX_BIRTH_AGE_YEARS;
export const MIN_BIRTH_YEAR = agregadorDeFormatadores.MIN_BIRTH_YEAR;
export const sanitizeBirthDateDigits = agregadorDeFormatadores.sanitizeBirthDateDigits;
export const validateBirthDateDigits8 = agregadorDeFormatadores.validateBirthDateDigits8;
export const validateCalendarDateDigits8 = agregadorDeFormatadores.validateCalendarDateDigits8;
export const calendarDateValidationUserMessage = agregadorDeFormatadores.calendarDateValidationUserMessage;
export const birthDateValidationUserMessage = agregadorDeFormatadores.birthDateValidationUserMessage;
export const formatBirthDigitsBR = agregadorDeFormatadores.formatBirthDigitsBR;
export const birthDigitsToISO = agregadorDeFormatadores.birthDigitsToISO;
export const isPlausibleBirthISODate = agregadorDeFormatadores.isPlausibleBirthISODate;
export const api = agregadorDeFormatadores.api;
