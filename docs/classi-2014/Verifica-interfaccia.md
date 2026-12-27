# Verifica dell’interfaccia delle classi

Riferimenti per la [revisione persistente](Prompt-revisione-persistente.md) sono la scheda dopo `b36b89fe` e la console Attacchi. Le verifiche qui raccolte riguardano il VTT di sviluppo in copie isolate.

## Menu della scheda e comandi di attivazione

I menu inseriti direttamente nella riga dei comandi non ricevevano lo stile dei gruppi della scheda. Nel VTT erano alti 17 px, senza angoli arrotondati. Ora seguono la stessa regola di Fonte di Magia. Restano invariati i menu di scelta che hanno già il proprio stile. Il pulsante di Consapevolezza Primordiale dice «Attiva». Lo slot, la durata e la disponibilità si leggono nel menu. L’azione è già indicata sotto il nome della capacità. Per i soli usi registrati a mano la scheda indica «Registra uso».

Verificati 1.106 test mirati e le due build. Nel VTT la prova iniziale ha superato 12 controlli su 12, quella finale 16 su 16. A parità di scheda da 440 × 560 px, Consapevolezza Primordiale, Sussurri Psichici, Teletrasporto Psichico e Magia Corroborante hanno altezza 28 px e raggio 7 px come Fonte di Magia. Nessuno scorrimento orizzontale per Ranger 11 e Ladro 9, Barbaro 8 o Stregone 6 e Mago 14. Verificato il mantenimento dell’aspetto di Impeto Selvaggio.

Nella verifica aggiuntiva da tastiera, la freccia giù seleziona la seconda opzione conservando il focus in Consapevolezza Primordiale, Magia Corroborante e Fonte di Magia. Nel Barbaro la scelta di recuperare uno slot faceva comparire il campo del d3 su una riga intera. Il campo ora è largo 64 px e resta accanto al menu e a «Conferisci». Verificati 23 controlli su 23, compreso l’allineamento dei tre comandi nel VTT.

La passata finale comprende ancora le altre superfici condivise, gli stati disabilitati, la navigazione da tastiera e i nomi lunghi.
