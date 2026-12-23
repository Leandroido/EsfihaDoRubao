import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchAddressByCep, searchAddressesByStreet } from './addressLookupService';

describe('addressLookupService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('consulta CEP válido no ViaCEP e normaliza retorno', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        cep: '11660-000',
        logradouro: 'Avenida Arthur Costa Filho',
        bairro: 'Centro',
        localidade: 'Caraguatatuba',
        uf: 'sp',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await fetchAddressByCep('11660000');
    expect(fetchMock).toHaveBeenCalledWith('https://viacep.com.br/ws/11660000/json/');
    expect(res).toEqual({
      cep: '11660-000',
      street: 'Avenida Arthur Costa Filho',
      neighborhood: 'Centro',
      city: 'Caraguatatuba',
      state: 'SP',
    });
  });

  it('rejeita CEP inválido ou não encontrado com mensagem amigável', async () => {
    await expect(fetchAddressByCep('123')).rejects.toThrow(/8 dígitos/);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ erro: true }) }));
    await expect(fetchAddressByCep('99999999')).rejects.toThrow(/não encontrado/i);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    await expect(fetchAddressByCep('11660000')).rejects.toThrow(/indisponível/i);
  });

  it('busca ruas por cidade e retorna sugestões quando há >= 3 caracteres', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        { cep: '11660-050', logradouro: 'Rua Altino Arantes', bairro: 'Centro', localidade: 'Caraguatatuba', uf: 'SP' },
        { cep: '11660-000', logradouro: '', bairro: 'Centro', localidade: 'Caraguatatuba', uf: 'SP' },
      ],
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await searchAddressesByStreet('SP', 'Caraguatatuba', 'Ru')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();

    const list = await searchAddressesByStreet('SP', 'Caraguatatuba', 'Altino');
    expect(list).toHaveLength(1);
    expect(list[0].street).toBe('Rua Altino Arantes');
  });
});
