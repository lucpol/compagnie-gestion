import { describe, expect, it } from 'vitest';
import type { Membre, Obligation, Reunion } from '../db';
import { ajouterMois, aSurveiller, cotisations, declarationApres, depuisModele, etat, marquerFaite, MODELES_OBLIGATIONS, modelesManquants, prochaineDate, trameDePv } from './association';

const ob = (o: Partial<Obligation>): Obligation => ({ modele: '', titre: 'x', domaine: 'Autre', echeance: '', periodiciteMois: 12, detail: '', source: '', faiteLe: '', notes: '', ...o });
const membre = (o: Partial<Membre>): Membre => ({ prenom: 'A', nom: 'B', email: '', telephone: '', adresse: '', roles: [], depuis: '2024-01-01', cotisations: {}, notes: '', sorti: '', creeLe: '', ...o });

describe('association', () => {
  it('calcule les dates', () => {
    expect(prochaineDate('06-30', '2026-12-09')).toBe('2027-06-30');
    expect(prochaineDate('12-31', '2026-12-09')).toBe('2026-12-31');
    expect(ajouterMois('2026-01-31', 1)).toBe('2026-02-28');
    expect(ajouterMois('2023-05-10', 60)).toBe('2028-05-10');
  });
  it('installe les modèles une seule fois, sans la déclaration ponctuelle', () => {
    const m = modelesManquants([]);
    expect(m.find((x) => x.modele === 'declaration-changements')).toBeUndefined();
    const installees = m.map((x) => depuisModele(x, '2026-12-09'));
    expect(modelesManquants(installees)).toHaveLength(0);
    expect(installees.find((o) => o.modele === 'licence')!.echeance).toBe('');
    expect(MODELES_OBLIGATIONS.every((x) => x.source)).toBe(true);
  });
  it('donne l\'état et repousse une obligation récurrente faite', () => {
    expect(etat(ob({ echeance: '2026-12-01' }), '2026-12-09')).toBe('en retard');
    expect(etat(ob({ echeance: '2026-12-20' }), '2026-12-09')).toBe('ce mois-ci');
    expect(etat(ob({ echeance: '2027-06-30' }), '2026-12-09')).toBe('à venir');
    expect(etat(ob({}), '2026-12-09')).toBe('date à saisir');
    const faite = marquerFaite(ob({ echeance: '2026-12-01' }), '2026-12-09');
    expect(faite.echeance).toBe('2027-12-01');
    expect(faite.faiteLe).toBe('2026-12-09');
    expect(etat(marquerFaite(ob({ echeance: '2026-12-01', periodiciteMois: 0 }), '2026-12-09'), '2026-12-09')).toBe('faite');
  });
  it('liste ce qui est à surveiller', () => {
    const l = aSurveiller([ob({ echeance: '2027-03-01' }), ob({ echeance: '2026-12-20', titre: 'b' }), ob({ echeance: '2026-11-01', titre: 'a' })], '2026-12-09', 30);
    expect(l.map((o) => o.titre)).toEqual(['a', 'b']);
  });
  it('crée la déclaration à 3 mois après une réunion', () => {
    const r = { type: 'Assemblée générale ordinaire', date: '2027-06-15' } as Reunion;
    const d = declarationApres(r, 'dirigeants');
    expect(d.echeance).toBe('2027-09-15');
    expect(d.titre).toContain('dirigeants');
  });
  it('compte les cotisations et prépare le PV', () => {
    const ms = [membre({ id: 1, prenom: 'Ana', cotisations: { '2026': { montant: 20, le: '2026-10-01' } } }), membre({ id: 2 }), membre({ id: 3, sorti: '2025-01-01', cotisations: { '2026': { montant: 20, le: '' } } })];
    expect(cotisations(ms, '2026')).toEqual({ membres: 2, ajour: 1, montant: 20 });
    const pv = trameDePv({ type: 'Bureau', date: '2026-12-09', lieu: '', ordreDuJour: '1. Budget', presents: [1], representes: [2], decisions: '', pv: '', convocationEnvoyeeLe: '', pvSigneLe: '', creeLe: '' }, ms, 'Mauteurs');
    expect(pv).toContain('Présents (1) : Ana B');
    expect(pv).toContain('1. Budget');
  });
});
