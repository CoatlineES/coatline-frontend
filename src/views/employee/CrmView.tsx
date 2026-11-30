import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, Users, Search, Plus, Edit2, Edit3, Trash2, 
  AlertCircle, CheckCircle, RefreshCw, X, Mail, Phone, Briefcase,
  LayoutGrid, TrendingUp, FileText, BarChart2, Book, Clock, Calendar, PhoneCall, CheckSquare, Wand2, ChevronDown, ChevronRight, ExternalLink, Download, History, User, Filter,
  Copy, Check, Target, GitMerge, Eye, Star, Ban } from 'lucide-react';
import {
  parseContactTagAndNotes,
  buildContactNotesWithTag,
  getContactCommercialStatus,
  ContactCommercialTag
} from '../../utils/contactCommercialStatus';
import { accountsService, contactsService, Account, Contact } from '../../services/crm.service';
import { activitiesService, Activity, ActivityType, ActivityResult, ActivityStatus, ACTIVITY_RESULT_OPTIONS, ACTIVITY_RESULT_LABELS } from '../../services/activities.service';
import { dealsService, Deal, DealStage } from '../../services/deals.service';
import { usersService } from '../../services/users.service';
import { projectsService } from '../../services/projects.service';
import { UserResponse } from '../../services/types';
import api from '../../services/api';
import { exportActivitiesToExcel } from '../../utils/exportActivityReport';
import { exportAccountsKpiToExcel } from '../../utils/exportAccountsKpiReport';
import { exportContactsKpiToExcel } from '../../utils/exportContactsKpiReport';
import { exportDealsKpiToExcel } from '../../utils/exportDealsKpiReport';
import { ActivityKpiPdfReport } from '../../components/ActivityKpiPdfReport';
// @ts-ignore
import html2pdf from 'html2pdf.js';
import * as XLSX from 'xlsx';

import QuotationListView from './quotations/QuotationListView';
import QuotationDetailView from './quotations/QuotationDetailView';
import CreateQuotationModal from './quotations/CreateQuotationModal';

import LibraryView from './library/LibraryView';
import Record360Modal from './Record360Modal';
import CrmReportsView from './reports/CrmReportsView';
import { BulkActivityModal, BulkActivityTemplate } from '../../components/common/BulkActivityModal';
import { BulkRescheduleModal } from '../../components/common/BulkRescheduleModal';
import { BulkEditActivitiesModal } from '../../components/common/BulkEditActivitiesModal';
import { SectorAutocomplete } from '../../components/common/SectorAutocomplete';
import { SectorMultiSelect } from '../../components/common/SectorMultiSelect';
import { ManageSectorsModal } from '../../components/common/ManageSectorsModal';
import { sectorsService, SectorItem } from '../../services/sectors.service';
import { useAuth } from '../../contexts/AuthContext';

import { ImportSuccessOverlay } from '../../components/animations/UI/ImportSuccessOverlay';
import { MergeEntitiesModal } from '../../components/common/MergeEntitiesModal';


type Tab = 'dashboard' | 'accounts' | 'contacts' | 'deals' | 'quotations' | 'reports' | 'library';

const DEAL_STAGES: { value: DealStage; label: string; color: string }[] = [
  { value: DealStage.LEAD, label: 'Lead', color: 'bg-blue-400' },
  { value: DealStage.QUALIFIED, label: 'Cualificado', color: 'bg-indigo-400' },
  { value: DealStage.PROPOSAL, label: 'Propuesta', color: 'bg-amber-400' },
  { value: DealStage.NEGOTIATION, label: 'Negociación', color: 'bg-orange-400' },
  { value: DealStage.WON, label: 'Ganado', color: 'bg-emerald-400' },
  { value: DealStage.LOST, label: 'Perdido', color: 'bg-red-400' },
];

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

function SearchableAccountSelect({ 
  accounts, 
  value, 
  onChange, 
  disabled = false,
  placeholder = "Buscar o seleccionar empresa..."
}: { 
  accounts: Account[], 
  value: string, 
  onChange: (id: string) => void,
  disabled?: boolean,
  placeholder?: string
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  
  const selectedAccount = accounts.find(a => a.id === value);
  const filteredAccounts = accounts.filter(a => 
    (a?.name || '').toLowerCase().includes(search.toLowerCase()) || 
    (a?.cif && a.cif.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="relative">
      <div 
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm flex items-center justify-between cursor-pointer ${disabled ? 'opacity-50 cursor-not-allowed' : 'focus-within:ring-2 focus-within:ring-[#001c3a]/50'}`}
      >
        <span className={selectedAccount ? "text-slate-800" : "text-slate-400"}>
          {selectedAccount ? selectedAccount.name : placeholder}
        </span>
        <ChevronDown size={16} className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </div>
      
      <AnimatePresence>
        {isOpen && !disabled && (
          <>
            <div className="fixed inset-0 z-[100]" onClick={() => setIsOpen(false)}></div>
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute z-[110] w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
            >
              <div className="p-3 border-b border-slate-100 flex items-center gap-2 bg-slate-50/50">
                <Search size={16} className="text-slate-400" />
                <input
                  autoFocus
                  type="text"
                  placeholder="Buscar por nombre o CIF..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full text-sm bg-transparent outline-none text-slate-700"
                />
              </div>
              <div className="max-h-60 overflow-y-auto custom-scrollbar">
                {filteredAccounts.length === 0 ? (
                  <div className="p-4 text-sm text-slate-500 text-center">No se encontraron empresas</div>
                ) : (
                  filteredAccounts.map(acc => (
                    <div
                      key={acc.id}
                      onClick={() => {
                        onChange(acc.id);
                        setIsOpen(false);
                        setSearch('');
                      }}
                      className={`px-4 py-3 text-sm cursor-pointer hover:bg-slate-50 flex flex-col border-b border-slate-50 last:border-none transition-colors ${value === acc.id ? 'bg-blue-50/50 text-[#001c3a] font-bold' : 'text-slate-700'}`}
                    >
                      <span>{acc.name}</span>
                      {acc.cif && <span className="text-xs text-slate-400 mt-0.5 font-medium">CIF: {acc.cif}</span>}
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function SearchableAccountFilter({ 
  accounts, 
  value, 
  onChange, 
  disabled = false,
  placeholder = "Todas las empresas",
  allValue = "ALL",
  className = "",
  activitiesCount = {}
}: { 
  accounts: Account[], 
  value: string, 
  onChange: (id: string) => void,
  disabled?: boolean,
  placeholder?: string,
  allValue?: string,
  className?: string,
  activitiesCount?: Record<string, number>
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  const isAll = value === allValue || !value;
  const selectedAccount = isAll ? null : accounts.find(a => a.id === value);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearch('');
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const validAccounts = useMemo(() => {
    return accounts.filter(a => {
      if (!a || !a.name) return false;
      const t = a.name.trim();
      return t.length > 0 && !/^[-_.\s…]+$/.test(t);
    });
  }, [accounts]);

  const sortedAccounts = useMemo(() => {
    return [...validAccounts].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  }, [validAccounts]);

  const filteredAccounts = useMemo(() => {
    if (!search.trim()) return sortedAccounts;
    const q = search.toLowerCase().trim();
    return sortedAccounts.filter(a => 
      a.name.toLowerCase().includes(q) || 
      (a.cif && a.cif.toLowerCase().includes(q)) ||
      (a.city && a.city.toLowerCase().includes(q)) ||
      (a.sector && a.sector.toLowerCase().includes(q))
    );
  }, [sortedAccounts, search]);

  return (
    <div className={`relative ${className}`}>
      <div 
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`px-3 py-2 min-w-[210px] h-[38px] bg-white border rounded-xl text-sm font-medium flex items-center justify-between cursor-pointer shadow-sm transition-all select-none ${
          disabled 
            ? 'opacity-50 cursor-not-allowed border-slate-200 text-slate-400' 
            : selectedAccount 
              ? 'border-[#001c3a]/40 bg-blue-50/40 text-[#001c3a] font-semibold ring-2 ring-[#001c3a]/10 hover:bg-blue-50/60' 
              : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
        }`}
      >
        <div className="flex items-center gap-2 truncate mr-1">
          <Building2 size={15} className={`shrink-0 ${selectedAccount ? 'text-[#001c3a]' : 'text-slate-400'}`} />
          <span className="truncate">
            {selectedAccount ? selectedAccount.name : placeholder}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {selectedAccount && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(allValue);
                setSearch('');
              }}
              className="p-0.5 rounded-md hover:bg-red-100 text-slate-400 hover:text-red-600 transition-colors"
              title="Borrar filtro de empresa"
            >
              <X size={14} />
            </button>
          )}
          <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </div>
      
      <AnimatePresence>
        {isOpen && !disabled && (
          <>
            <div className="fixed inset-0 z-[100]" onClick={() => setIsOpen(false)}></div>
            <motion.div 
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="absolute z-[110] left-0 mt-1.5 w-80 sm:w-96 bg-white border border-slate-200/90 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
            >
              {/* Search Box */}
              <div className="p-2.5 border-b border-slate-100 bg-slate-50/70">
                <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl focus-within:ring-2 focus-within:ring-[#001c3a]/20 focus-within:border-[#001c3a]/40 shadow-inner">
                  <Search size={15} className="text-slate-400 shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Buscar empresa por nombre, CIF, ciudad..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && filteredAccounts.length > 0) {
                        onChange(filteredAccounts[0].id);
                        setIsOpen(false);
                        setSearch('');
                      }
                    }}
                    className="w-full text-sm bg-transparent outline-none text-slate-800 placeholder:text-slate-400"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        searchInputRef.current?.focus();
                      }}
                      className="text-slate-400 hover:text-slate-600 p-0.5 rounded"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              {/* Account list options */}
              <div className="max-h-64 overflow-y-auto custom-scrollbar divide-y divide-slate-50">
                {/* Todas las empresas Option */}
                {(!search.trim() || 'todas las empresas'.includes(search.toLowerCase())) && (
                  <div
                    onClick={() => {
                      onChange(allValue);
                      setIsOpen(false);
                      setSearch('');
                    }}
                    className={`px-3.5 py-2.5 text-sm cursor-pointer hover:bg-slate-50 flex items-center justify-between transition-colors ${
                      isAll ? 'bg-blue-50/70 text-[#001c3a] font-bold' : 'text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isAll ? 'bg-[#001c3a] text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <Building2 size={14} />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium">Todas las empresas</span>
                        <span className="text-[11px] text-slate-400 font-normal">Sin filtro de empresa ({validAccounts.length})</span>
                      </div>
                    </div>
                    {isAll && <Check size={16} className="text-[#001c3a] shrink-0" />}
                  </div>
                )}

                {/* Filtered Accounts */}
                {filteredAccounts.length === 0 ? (
                  <div className="p-6 text-center flex flex-col items-center justify-center gap-2">
                    <Building2 size={28} className="text-slate-300" />
                    <p className="text-xs text-slate-500 font-medium">No se encontró ninguna empresa que coincida con "{search}"</p>
                    <button 
                      type="button" 
                      onClick={() => { setSearch(''); searchInputRef.current?.focus(); }}
                      className="text-xs font-semibold text-blue-600 hover:underline mt-1"
                    >
                      Limpiar búsqueda
                    </button>
                  </div>
                ) : (
                  filteredAccounts.map(acc => {
                    const isSelected = value === acc.id;
                    const actCount = activitiesCount[acc.id] || 0;
                    return (
                      <div
                        key={acc.id}
                        onClick={() => {
                          onChange(acc.id);
                          setIsOpen(false);
                          setSearch('');
                        }}
                        className={`px-3.5 py-2.5 text-sm cursor-pointer hover:bg-blue-50/40 flex items-center justify-between gap-3 transition-colors ${
                          isSelected ? 'bg-blue-50/80 text-[#001c3a] font-semibold' : 'text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isSelected ? 'bg-[#001c3a] text-white shadow-sm' : 'bg-slate-100 text-slate-500'}`}>
                            <Building2 size={14} />
                          </div>
                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="truncate text-sm font-medium text-slate-800">{acc.name}</span>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 font-normal mt-0.5">
                              {acc.cif && <span className="font-mono text-slate-500">CIF: {acc.cif}</span>}
                              {acc.city && <span>• {acc.city}</span>}
                              {acc.sector && (
                                <span className="bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded text-[10px] font-medium truncate max-w-[120px]">
                                  {acc.sector}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {actCount > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                              {actCount} {actCount === 1 ? 'act.' : 'act.'}
                            </span>
                          )}
                          {isSelected && <Check size={16} className="text-[#001c3a]" />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer status */}
              <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
                <span>{filteredAccounts.length} de {validAccounts.length} empresas</span>
                <span className="text-[10px] text-slate-400 hidden sm:inline">↵ Selecciona primera</span>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function SearchableContactFilter({ 
  contacts, 
  value, 
  onChange, 
  disabled = false,
  placeholder = "Todos los contactos"
}: { 
  contacts: Contact[], 
  value: string, 
  onChange: (id: string) => void,
  disabled?: boolean,
  placeholder?: string
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  const selectedContact = value === 'ALL' || !value ? null : contacts.find(c => c.id === value);
  const isAll = value === 'ALL' || !value;

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearch('');
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const filteredContacts = useMemo(() => {
    if (!search.trim()) return contacts;
    const q = search.toLowerCase().trim();
    return contacts.filter(c => 
      (c.name && c.name.toLowerCase().includes(q)) || 
      (c.email && c.email.toLowerCase().includes(q)) ||
      (c.phone && c.phone.toLowerCase().includes(q)) ||
      (c.position && c.position.toLowerCase().includes(q))
    );
  }, [contacts, search]);

  return (
    <div className="relative">
      <div 
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`px-3 py-2 min-w-[200px] h-[38px] bg-white border rounded-xl text-sm font-medium flex items-center justify-between cursor-pointer shadow-sm transition-all select-none ${
          disabled 
            ? 'opacity-50 cursor-not-allowed border-slate-200 text-slate-400' 
            : selectedContact 
              ? 'border-[#001c3a]/40 bg-blue-50/40 text-[#001c3a] font-semibold ring-2 ring-[#001c3a]/10 hover:bg-blue-50/60' 
              : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
        }`}
      >
        <div className="flex items-center gap-2 truncate mr-1">
          <User size={15} className={`shrink-0 ${selectedContact ? 'text-[#001c3a]' : 'text-slate-400'}`} />
          <span className="truncate">
            {selectedContact ? selectedContact.name : placeholder}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {selectedContact && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('ALL');
                setSearch('');
              }}
              className="p-0.5 rounded-md hover:bg-red-100 text-slate-400 hover:text-red-600 transition-colors"
              title="Borrar filtro de contacto"
            >
              <X size={14} />
            </button>
          )}
          <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </div>
      
      <AnimatePresence>
        {isOpen && !disabled && (
          <>
            <div className="fixed inset-0 z-[100]" onClick={() => setIsOpen(false)}></div>
            <motion.div 
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="absolute z-[110] left-0 mt-1.5 w-72 sm:w-80 bg-white border border-slate-200/90 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-2.5 border-b border-slate-100 bg-slate-50/70">
                <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl focus-within:ring-2 focus-within:ring-[#001c3a]/20 focus-within:border-[#001c3a]/40 shadow-inner">
                  <Search size={14} className="text-slate-400 shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Buscar contacto..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && filteredContacts.length > 0) {
                        onChange(filteredContacts[0].id);
                        setIsOpen(false);
                        setSearch('');
                      }
                    }}
                    className="w-full text-sm bg-transparent outline-none text-slate-800 placeholder:text-slate-400"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        searchInputRef.current?.focus();
                      }}
                      className="text-slate-400 hover:text-slate-600 p-0.5 rounded"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-60 overflow-y-auto custom-scrollbar divide-y divide-slate-50">
                {(!search.trim() || 'todos los contactos'.includes(search.toLowerCase())) && (
                  <div
                    onClick={() => {
                      onChange('ALL');
                      setIsOpen(false);
                      setSearch('');
                    }}
                    className={`px-3.5 py-2.5 text-sm cursor-pointer hover:bg-slate-50 flex items-center justify-between transition-colors ${
                      isAll ? 'bg-blue-50/70 text-[#001c3a] font-bold' : 'text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isAll ? 'bg-[#001c3a] text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <User size={14} />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium">Todos los contactos</span>
                        <span className="text-[11px] text-slate-400 font-normal">Sin filtro de contacto ({contacts.length})</span>
                      </div>
                    </div>
                    {isAll && <Check size={16} className="text-[#001c3a]" />}
                  </div>
                )}

                {filteredContacts.length === 0 ? (
                  <div className="p-6 text-center flex flex-col items-center justify-center gap-2">
                    <User size={28} className="text-slate-300" />
                    <p className="text-xs text-slate-500 font-medium">No se encontraron contactos</p>
                  </div>
                ) : (
                  filteredContacts.map(contact => {
                    const isSelected = value === contact.id;
                    return (
                      <div
                        key={contact.id}
                        onClick={() => {
                          onChange(contact.id);
                          setIsOpen(false);
                          setSearch('');
                        }}
                        className={`px-3.5 py-2.5 text-sm cursor-pointer hover:bg-blue-50/40 flex items-center justify-between transition-colors ${
                          isSelected ? 'bg-blue-50/80 text-[#001c3a] font-semibold' : 'text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isSelected ? 'bg-[#001c3a] text-white' : 'bg-slate-100 text-slate-500'}`}>
                            <User size={14} />
                          </div>
                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="truncate text-sm font-medium text-slate-800">{contact.name}</span>
                            {(contact.email || contact.phone || contact.position) && (
                              <div className="flex items-center gap-2 text-[11px] text-slate-400 font-normal truncate mt-0.5">
                                {contact.position && <span className="text-slate-500">{contact.position}</span>}
                                {contact.email && <span>• {contact.email}</span>}
                                {contact.phone && <span>• {contact.phone}</span>}
                              </div>
                            )}
                          </div>
                        </div>
                        {isSelected && <Check size={16} className="text-[#001c3a] shrink-0 ml-2" />}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="px-3.5 py-1.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-400">
                {filteredContacts.length} contactos disponibles
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function CrmView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as Tab) || 'dashboard';
  const [activeTab, setActiveTab] = useState<Tab>(initialTab);

  // Sync tab state with URL
  useEffect(() => {
    if (activeTab !== searchParams.get('tab')) {
      setSearchParams({ tab: activeTab }, { replace: true });
    }
  }, [activeTab, setSearchParams]);

  // Handle direct links (from notifications)
  useEffect(() => {
    const dealId = searchParams.get('dealId');
    if (dealId) {
      dealsService.getById(dealId)
        .then(d => {
          setViewingDeal(d);
        })
        .catch(err => console.error('Error fetching linked deal:', err))
        .finally(() => {
          const newParams = new URLSearchParams(searchParams);
          newParams.delete('dealId');
          setSearchParams(newParams, { replace: true });
        });
    }
  }, [searchParams, setSearchParams]);
  
  // Master Data State
  const { user } = useAuth();
  const currentUserRole = typeof user?.role === 'object' ? (user?.role as any)?.name : user?.role;
  const canDeleteActivity = currentUserRole === 'SUPERADMIN' || currentUserRole === 'ADMIN';
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [businessLines, setBusinessLines] = useState<{id: string, name: string}[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  
  // UI state
  const ITEMS_PER_PAGE = 25;
  const [accountsPage, setAccountsPage] = useState(1);
  const [contactsPage, setContactsPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false);
  const [importCount, setImportCount] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
    const [importErrors, setImportErrors] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsLoading(true);
      const reader = new FileReader();
      
      reader.onload = async (evt) => {
        try {
          const bstr = evt.target?.result;
          const wb = XLSX.read(bstr, { type: 'binary' });
          const wsname = wb.SheetNames[0];
          const ws = wb.Sheets[wsname];
          const data = XLSX.utils.sheet_to_json(ws);

          if (data.length === 0) {
            toast.error('El archivo está vacío');
            return;
          }

          let response;
            let totalAttempted = 0;
            if (activeTab === 'accounts') {
            // Map headers for Accounts (Empresas)
            // Esperamos: Nombre, CIF, Sector, Email, Teléfono, Ciudad
            const mappedData = data.map((row: any) => ({
              name: row['Nombre'] || row['name'] || row['NAME'] || row['__EMPTY'] || row['Empresa'] || (Object.values(row)[0] as string),
              cif: row['CIF'] || row['cif'],
              sector: row['Sector'] || row['sector'],
              email: row['Email'] || row['email'] || row['Correo'],
              phone: String(row['Teléfono'] || row['Telefono'] || row['phone'] || ''),
              city: row['Ciudad'] || row['city'],
              notes: row['Notas'] || row['notas'] || row['Notes'] || row['notes'] || '',
            })).filter(item => !!item.name && item.name.trim().length > 0 && !/^[-_.\s…]+$/.test(item.name.trim())); // Filter out empty or symbol-only rows

            totalAttempted = mappedData.length;
              response = await accountsService.bulkCreate(mappedData);
          } else if (activeTab === 'contacts') {
            // Map headers for Contacts (Contactos)
            // Esperamos: Empresa, Nombre, Email, Teléfono, Cargo, Notas, Cliente/Tipo (opcional)
            const mappedData = data.map((row: any) => {
              const values = Object.values(row);
              const rawNotes = String(row['Notas'] || row['notas'] || row['Notes'] || row['notes'] || row['__EMPTY_5'] || (values[5] as string) || '');
              const rawClientCol = String(row['Cliente'] || row['cliente'] || row['Es Cliente'] || row['Tipo'] || row['tipo'] || row['Estatus'] || '').trim().toLowerCase();
              let tag: ContactCommercialTag | null = null;
              if (['si', 'sí', 'cliente', 'client', 'true', '1', 'ya es cliente'].includes(rawClientCol)) {
                tag = 'CLIENT';
              } else if (['no llamar', 'descartado', 'no target', 'bloqueado'].includes(rawClientCol)) {
                tag = 'DO_NOT_CALL';
              }
              const finalNotes = tag ? buildContactNotesWithTag(rawNotes, tag) : rawNotes;

              return {
                accountName: row['Empresa'] || row['empresa'] || row['__EMPTY'] || (values[0] as string),
                name: row['Nombre'] || row['name'] || row['NAME'] || row['__EMPTY_1'] || (values[1] as string),
                email: row['Email'] || row['email'] || row['Correo'] || row['__EMPTY_2'] || (values[2] as string) || null,
                phone: String(row['Teléfono'] || row['Telefono'] || row['phone'] || row['__EMPTY_3'] || (values[3] as string) || ''),
                position: row['Cargo'] || row['cargo'] || row['position'] || row['__EMPTY_4'] || (values[4] as string) || '',
                notes: finalNotes,
              };
            }).filter(item => !!item.accountName && !!item.name);

            totalAttempted = mappedData.length;
              response = await contactsService.bulkCreate(mappedData);
          }
          
                          const duplicatedItems = totalAttempted - (response?.count || 0);
              if (duplicatedItems > 0 || response?.errors?.length > 0) {
                setDuplicateCount(duplicatedItems);
                  setImportErrors(response?.errors || []);
                console.error("Errores o duplicados en importación:", response?.errors || "Filas duplicadas ignoradas por Prisma");
              } else {
                setDuplicateCount(0);
                  setImportErrors([]);
              }
              
              if (response?.count >= 0) {
                setImportCount(response.count);
                setShowSuccessOverlay(true);
              }
          
          // Refresh data
          fetchData();
        } catch (err: any) {
          console.error('Error parseando excel:', err);
          toast.error(err.response?.data?.message || 'Error al procesar el archivo');
        } finally {
          setIsLoading(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
      };
      
      reader.readAsBinaryString(file);
    } catch (err) {
      setIsLoading(false);
      console.error('Error importando excel:', err);
      toast.error('Error al iniciar la importación');
    }
  };
  
  // Advanced Filters State
  const [accountsFilters, setAccountsFilters] = useState({ name: '', cif: '', sector: '', sectors: [] as string[], activityStatus: 'ALL', city: '', email: '', phone: '', startDate: '', endDate: '', orderBy: 'createdAt', orderDir: 'desc' });
  const debouncedAccountsFilters = useDebounce(accountsFilters, 500);

  const [contactsFilters, setContactsFilters] = useState({ name: '', email: '', phone: '', position: '', accountId: '', sector: '', sectors: [] as string[], activityStatus: 'ALL', commercialStatus: 'ALL', startDate: '', endDate: '', orderBy: 'createdAt', orderDir: 'desc' });
  const debouncedContactsFilters = useDebounce(contactsFilters, 500);

  const [dealsFilters, setDealsFilters] = useState({ name: '', amountMin: '', amountMax: '', stage: '', userId: '', accountId: '', contactId: '', startDate: '', endDate: '', closeDateFrom: '', closeDateTo: '' });
  const debouncedDealsFilters = useDebounce(dealsFilters, 500);

  const [quotationsFilters, setQuotationsFilters] = useState({ status: '', businessLineId: '', startDate: '', endDate: '' });
  const debouncedQuotationsFilters = useDebounce(quotationsFilters, 500);

  const [activitiesFilters, setActivitiesFilters] = useState({ subject: '', notes: '', activityType: '', result: '', userId: '', dealId: '', accountId: '', contactId: '', parentActivityId: '', startDate: '', endDate: '', completedAtFrom: '', completedAtTo: '', plannedDateFrom: '', plannedDateTo: '' });
  const debouncedActivitiesFilters = useDebounce(activitiesFilters, 500);

  const [dashboardActivityStatusFilter, setDashboardActivityStatusFilter] = useState('PLANNED');
  const [dashboardActivityUserFilter, setDashboardActivityUserFilter] = useState(() => (currentUserRole === 'SUPERADMIN' || currentUserRole === 'ADMIN') ? 'ALL' : (user?.id || 'ALL'));
  const [dashboardActivityDateFilter, setDashboardActivityDateFilter] = useState('ALL');
    const [dashboardActivitySort, setDashboardActivitySort] = useState('PLANNED_ASC');
  const [expandedDashboardActivityId, setExpandedDashboardActivityId] = useState<string | null>(null);
  const [dashboardActivityRangeFrom, setDashboardActivityRangeFrom] = useState('');
  const [dashboardActivityRangeTo, setDashboardActivityRangeTo] = useState('');
  const [dashboardActivityAccountFilter, setDashboardActivityAccountFilter] = useState('ALL');
  const [dashboardActivityContactFilter, setDashboardActivityContactFilter] = useState('ALL');
  const [dashboardActivityBusinessLineFilter, setDashboardActivityBusinessLineFilter] = useState('ALL');
  const [showMoreDashboardFilters, setShowMoreDashboardFilters] = useState(false);

  const [showFilters, setShowFilters] = useState(false);
  const [showMoreAccountsFilters, setShowMoreAccountsFilters] = useState(false);
  const [showMoreContactsFilters, setShowMoreContactsFilters] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const crmUsers = users.filter(u => {
    if (u.role?.name === 'CLIENT') return false;
    const uAny = u as any;
    const roleName = uAny.role?.name || '';
    const deptName = uAny.department?.name || '';
    const perms = uAny.customPermissions || [];
    const isSuperadmin = roleName === 'SUPERADMIN';
    const isAdmin = roleName === 'ADMIN';
    const isComercial = deptName === 'COMERCIAL';
    const isAdministracion = deptName === 'ADMINISTRACION';
    const hasPerm = (perm: string) => perms.includes(perm) || isSuperadmin;
    return isSuperadmin || (isAdmin && (isComercial || isAdministracion)) || hasPerm('crm') || hasPerm('admin');
  });

  const accountActivitiesCount = useMemo(() => {
    const counts: Record<string, number> = {};
    activities.forEach(act => {
      if (act.accountId) {
        counts[act.accountId] = (counts[act.accountId] || 0) + 1;
      }
    });
    return counts;
  }, [activities]);

  // Identify companies (accounts) that are already clients (have won deals, active/completed projects, or at least one client contact)
  const clientAccountIds = useMemo(() => {
    const ids = new Set<string>();
    deals.forEach(d => {
      if (d.accountId && d.stage === DealStage.WON) ids.add(d.accountId);
    });
    projects.forEach((p: any) => {
      if (p.accountId) ids.add(p.accountId);
    });
    contacts.forEach(c => {
      if (c.accountId && parseContactTagAndNotes(c.notes).explicitTag === 'CLIENT') {
        ids.add(c.accountId);
      }
    });
    return ids;
  }, [deals, projects, contacts]);

  const handleSetContactTag = async (contact: Contact, newTag: ContactCommercialTag | null) => {
    const updatedNotes = buildContactNotesWithTag(contact.notes, newTag);
    // Optimistic update
    setContacts(prev => prev.map(c => c.id === contact.id ? { ...c, notes: updatedNotes } : c));
    try {
      await contactsService.update(contact.id, { notes: updatedNotes });
      const label = newTag === 'CLIENT' ? 'Ya es Cliente ⭐' : newTag === 'DO_NOT_CALL' ? 'No llamar 🚫' : 'Prospecto 🔵';
      toast.success(`${contact.name || 'Contacto'} marcado como ${label}`);
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al actualizar etiqueta del contacto', 'error');
      fetchData();
    }
  };

  const handleBulkSetContactTag = async (newTag: ContactCommercialTag | null) => {
    const ids = Array.from(selectedContacts);
    if (ids.length === 0) return;
    try {
      setIsLoading(true);
      const targetContacts = contacts.filter(c => selectedContacts.has(c.id));
      await Promise.all(
        targetContacts.map(c => {
          const updatedNotes = buildContactNotesWithTag(c.notes, newTag);
          return contactsService.update(c.id, { notes: updatedNotes });
        })
      );
      const label = newTag === 'CLIENT' ? 'Ya es Cliente ⭐' : newTag === 'DO_NOT_CALL' ? 'No llamar 🚫' : 'Prospecto 🔵';
      showNotification(`${ids.length} ${ids.length === 1 ? 'contacto marcado' : 'contactos marcados'} como ${label}`);
      setSelectedContacts(new Set());
      setIsBulkSelectionModeContacts(false);
      fetchData();
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al etiquetar contactos en lote', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const [exportingTarget, setExportingTarget] = useState<'excel' | 'pdf' | null>(null);
  const pdfRef = React.useRef<HTMLDivElement>(null);
  const [pdfData, setPdfData] = useState<any>(null);

  const handleExportDashboardActivities = async (format: 'excel' | 'pdf') => {
    setExportingTarget(format);
    try {
      let filtersInfo = 'Panel de Control - Mis actividades pendientes';
      if (dashboardActivityStatusFilter !== 'ALL') filtersInfo += ` | Estado: ${dashboardActivityStatusFilter}`;
      if (dashboardActivityUserFilter !== 'ALL') {
        const u = users.find(x => x.id === dashboardActivityUserFilter);
        if (u) filtersInfo += ` | Responsable: ${u.display_name || u.name}`;
      }
      if (dashboardActivityAccountFilter !== 'ALL') {
        const a = accounts.find(x => x.id === dashboardActivityAccountFilter);
        if (a) filtersInfo += ` | Empresa: ${a.name}`;
      }
      if (dashboardActivityContactFilter !== 'ALL') {
        const c = contacts.find(x => x.id === dashboardActivityContactFilter);
        if (c) filtersInfo += ` | Contacto: ${c.name}`;
      }
      if (dashboardActivityDateFilter !== 'ALL') {
        filtersInfo += ` | Fecha: ${dashboardActivityDateFilter}`;
      }

      const params = new URLSearchParams();
      if (dashboardActivityUserFilter !== 'ALL') params.append('userId', dashboardActivityUserFilter);
      if (dashboardActivityAccountFilter !== 'ALL') params.append('accountId', dashboardActivityAccountFilter);
      if (dashboardActivityContactFilter !== 'ALL') params.append('contactId', dashboardActivityContactFilter);
      if (dashboardActivityBusinessLineFilter !== 'ALL') params.append('businessLineId', dashboardActivityBusinessLineFilter);

      const now = new Date();
      const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const today1 = new Date(today0.getTime() + 86400000 - 1);
      if (dashboardActivityDateFilter === 'TODAY') {
        params.append('startDate', today0.toISOString());
        params.append('endDate', today1.toISOString());
      } else if (dashboardActivityDateFilter === 'TOMORROW') {
        const tomorrow0 = new Date(today0.getTime() + 86400000);
        const tomorrow1 = new Date(tomorrow0.getTime() + 86400000 - 1);
        params.append('startDate', tomorrow0.toISOString());
        params.append('endDate', tomorrow1.toISOString());
      } else if (dashboardActivityDateFilter === 'WEEK') {
        const week1 = new Date(today0.getTime() + 7 * 86400000 - 1);
        params.append('startDate', today0.toISOString());
        params.append('endDate', week1.toISOString());
      } else if (dashboardActivityDateFilter === 'OVERDUE') {
        params.append('endDate', today0.toISOString());
      } else if (dashboardActivityDateFilter === 'RANGE') {
        if (dashboardActivityRangeFrom) {
          const [y, m, d] = dashboardActivityRangeFrom.split('-').map(Number);
          params.append('startDate', new Date(y, m - 1, d, 0, 0, 0, 0).toISOString());
        }
        if (dashboardActivityRangeTo) {
          const [y, m, d] = dashboardActivityRangeTo.split('-').map(Number);
          const to = new Date(y, m - 1, d, 23, 59, 59, 999);
          params.append('endDate', to.toISOString());
        }
      }
        
      // Agregar filtros globales de actividades
      if (debouncedSearchQuery) params.append('search', debouncedSearchQuery);
      if (debouncedActivitiesFilters.userId) params.append('userId', debouncedActivitiesFilters.userId);
      if (debouncedActivitiesFilters.activityType) params.append('activityType', debouncedActivitiesFilters.activityType);
      if (debouncedActivitiesFilters.result) params.append('result', debouncedActivitiesFilters.result);
      
        if (debouncedActivitiesFilters.startDate) { params.append('startDate', debouncedActivitiesFilters.startDate + 'T00:00:00.000Z'); }
        if (debouncedActivitiesFilters.endDate) { params.append('endDate', debouncedActivitiesFilters.endDate + 'T23:59:59.999Z'); }
        if (debouncedActivitiesFilters.completedAtFrom) { params.append('completedAtFrom', debouncedActivitiesFilters.completedAtFrom + 'T00:00:00.000Z'); }
        if (debouncedActivitiesFilters.completedAtTo) { params.append('completedAtTo', debouncedActivitiesFilters.completedAtTo + 'T23:59:59.999Z'); }
        if ((debouncedActivitiesFilters as any).plannedDateFrom) { params.append('plannedDateFrom', (debouncedActivitiesFilters as any).plannedDateFrom + 'T00:00:00.000Z'); }
        if ((debouncedActivitiesFilters as any).plannedDateTo) { params.append('plannedDateTo', (debouncedActivitiesFilters as any).plannedDateTo + 'T23:59:59.999Z'); }


      if (debouncedActivitiesFilters.startDate || debouncedActivitiesFilters.endDate) {
        filtersInfo += " | Creación: " + (debouncedActivitiesFilters.startDate || '*') + " a " + (debouncedActivitiesFilters.endDate || '*');
      }
      if (debouncedActivitiesFilters.completedAtFrom || debouncedActivitiesFilters.completedAtTo) {
        filtersInfo += " | Completado: " + (debouncedActivitiesFilters.completedAtFrom || '*') + " a " + (debouncedActivitiesFilters.completedAtTo || '*');
      }
      
      const res = await api.get(`/activities/export-report?${params.toString()}`);
      
      if (format === 'excel') {
        await exportActivitiesToExcel(res.data, filtersInfo);
      } else if (format === 'pdf') {
        setPdfData({ data: res.data, filtersInfo });
        setTimeout(() => {
          if (pdfRef.current) {
            html2pdf().from(pdfRef.current).set({
              margin: 10,
              filename: `Informe_Dashboard_${new Date().getTime()}.pdf`,
              image: { type: 'jpeg', quality: 0.98 },
              html2canvas: { scale: 2 },
              jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            }).save().then(() => setPdfData(null));
          }
        }, 500);
      }
    } catch (err) {
      console.error(err);
      alert('Error al exportar el reporte');
    } finally {
      if (format === 'excel') setExportingTarget(null);
      if (format === 'pdf') {
        setTimeout(() => setExportingTarget(null), 1500);
      }
    }
  };

  // Modal State
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showDealModal, setShowDealModal] = useState(false);
  const [showQuotationModal, setShowQuotationModal] = useState(false);
  
  // Quick Complete Activity State
  const [completingActivity, setCompletingActivity] = useState<Activity | null>(null);
  const [completingResult, setCompletingResult] = useState<ActivityResult | null>(null);
  const [completingNotes, setCompletingNotes] = useState('');
  const [scheduleNext, setScheduleNext] = useState(true);
  const [nextActivityType, setNextActivityType] = useState<ActivityType>(ActivityType.CALL);
  const [nextActivityDate, setNextActivityDate] = useState<string>(new Date(Date.now() + 86400000).toISOString().split('T')[0]);
  const [nextActivityTime, setNextActivityTime] = useState<string>('10:00');
  const [nextActivityUserId, setNextActivityUserId] = useState<string>('');
  const [nextActivitySubject, setNextActivitySubject] = useState<string>('Seg.');

  const [creatingQuotationForDeal, setCreatingQuotationForDeal] = useState<Deal | null>(null);
  const [creatingDealForActivityId, setCreatingDealForActivityId] = useState<string | null>(null);
  const [dealsView, setDealsView] = useState<'kanban' | 'list'>('kanban');
  const [viewingDeal, setViewingDeal] = useState<Deal | null>(null);
  const [highlightedActivityId, setHighlightedActivityId] = useState<string | null>(null);
  const [highlightedDealId, setHighlightedDealId] = useState<string | null>(null);
  const [highlightedContactId, setHighlightedContactId] = useState<string | null>(null);
  const [highlightedAccountId, setHighlightedAccountId] = useState<string | null>(null);
  const [viewingQuotationId, setViewingQuotationId] = useState<string | null>(null);
  const [dealActivities, setDealActivities] = useState<Activity[]>([]);
  const [deletingId, setDeletingId] = useState<{ id: string, type: 'account' | 'contact' | 'activity' | 'deal' } | null>(null);
  const [record360, setRecord360] = useState<{ id: string, type: 'account' | 'contact' | 'deal' | 'activity' | 'quotation', accountId: string } | null>(null);
  
  // Inline Note Editing State (para comentarios de actividades)
  const [editingNoteActivityId, setEditingNoteActivityId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState<string>('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  const handleSaveInlineNote = async (activityId: string) => {
    try {
      setIsSavingNote(true);
      const updated = await activitiesService.update(activityId, { notes: editingNoteText.trim() || null });
      setActivities(prev => prev.map(a => a.id === activityId ? { ...a, notes: updated.notes } : a));
      showNotification('Comentario actualizado correctamente');
      setEditingNoteActivityId(null);
    } catch (err: any) {
      console.error(err);
      showNotification(err?.response?.data?.message || 'Error al guardar el comentario', 'error');
    } finally {
      setIsSavingNote(false);
    }
  };

  // Note Modal State
  const [activeNoteModal, setActiveNoteModal] = useState<{
    title: string;
    entityName: string;
    subtitle?: string;
    notes: string;
    onEdit?: () => void;
  } | null>(null);
  const [copiedNote, setCopiedNote] = useState(false);

  // Sectors Management State
  const [sectorsList, setSectorsList] = useState<SectorItem[]>([]);
  const [showManageSectorsModal, setShowManageSectorsModal] = useState(false);

  // Contact Breakdown Expanded State
  const [expandedContactId, setExpandedContactId] = useState<string | null>(null);

  // Bulk Selection State
  const [showBulkActivityModal, setShowBulkActivityModal] = useState(false);
  const [isBulkSelectionMode, setIsBulkSelectionMode] = useState(false);
  const [selectedAccounts, setSelectedAccounts] = useState<Set<string>>(new Set());
  const [lastSelectedAccountId, setLastSelectedAccountId] = useState<string | null>(null);
  
  const [isBulkSelectionModeContacts, setIsBulkSelectionModeContacts] = useState(false);
  const [selectedContacts, setSelectedContacts] = useState<Set<string>>(new Set());
  const [lastSelectedContactId, setLastSelectedContactId] = useState<string | null>(null);

  const [isBulkSelectionModeActivities, setIsBulkSelectionModeActivities] = useState(false);
  const [selectedActivities, setSelectedActivities] = useState<Set<string>>(new Set());
  const [lastSelectedActivityId, setLastSelectedActivityId] = useState<string | null>(null);
  const [showBulkRescheduleModal, setShowBulkRescheduleModal] = useState(false);
  const [showBulkEditActivitiesModal, setShowBulkEditActivitiesModal] = useState(false);
  const [showBulkDeleteConfirmModal, setShowBulkDeleteConfirmModal] = useState(false);

  // Merge Entities State
  const [mergeModalConfig, setMergeModalConfig] = useState<{
    isOpen: boolean;
    type: 'account' | 'contact';
    entityA: Account | Contact | null;
    entityB?: Account | Contact | null;
  }>({
    isOpen: false,
    type: 'account',
    entityA: null,
    entityB: null,
  });

  const handleOpenMergeAccounts = (accA: Account, accB?: Account) => {
    setMergeModalConfig({
      isOpen: true,
      type: 'account',
      entityA: accA,
      entityB: accB || null,
    });
  };

  const handleOpenMergeContacts = (conA: Contact, conB?: Contact) => {
    setMergeModalConfig({
      isOpen: true,
      type: 'contact',
      entityA: conA,
      entityB: conB || null,
    });
  };

  const toggleBulkSelectionMode = () => {
    if (activeTab === 'contacts') {
      setIsBulkSelectionModeContacts(!isBulkSelectionModeContacts);
      setSelectedContacts(new Set());
      setLastSelectedContactId(null);
    } else {
      setIsBulkSelectionMode(!isBulkSelectionMode);
      setSelectedAccounts(new Set());
      setLastSelectedAccountId(null);
    }
  };

  const toggleAccountSelection = (id: string, shiftKey: boolean = false) => {
    const newSelection = new Set(selectedAccounts);
    const shouldSelect = !newSelection.has(id);

    if (shiftKey && lastSelectedAccountId && lastSelectedAccountId !== id) {
      const startIdx = filteredAccounts.findIndex(a => a.id === lastSelectedAccountId);
      const endIdx = filteredAccounts.findIndex(a => a.id === id);
      if (startIdx !== -1 && endIdx !== -1) {
        const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
        for (let i = from; i <= to; i++) {
          const itemId = filteredAccounts[i].id;
          if (shouldSelect) newSelection.add(itemId);
          else newSelection.delete(itemId);
        }
        window.getSelection()?.removeAllRanges();
        setSelectedAccounts(newSelection);
        setLastSelectedAccountId(id);
        return;
      }
    }

    if (shouldSelect) newSelection.add(id);
    else newSelection.delete(id);
    setSelectedAccounts(newSelection);
    setLastSelectedAccountId(id);
  };

  const toggleAllFilteredAccounts = () => {
    if (selectedAccounts.size === filteredAccounts.length && filteredAccounts.length > 0) {
      setSelectedAccounts(new Set());
      setLastSelectedAccountId(null);
    } else {
      setSelectedAccounts(new Set(filteredAccounts.map(a => a.id)));
    }
  };

  const togglePageAccounts = () => {
    const pageIds = paginatedAccounts.map(a => a.id);
    const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedAccounts.has(id));
    const next = new Set(selectedAccounts);
    if (allPageSelected) {
      pageIds.forEach(id => next.delete(id));
    } else {
      pageIds.forEach(id => next.add(id));
      if (pageIds.length > 0) setLastSelectedAccountId(pageIds[pageIds.length - 1]);
    }
    setSelectedAccounts(next);
  };

  const toggleContactSelection = (id: string, shiftKey: boolean = false) => {
    const newSelection = new Set(selectedContacts);
    const shouldSelect = !newSelection.has(id);

    if (shiftKey && lastSelectedContactId && lastSelectedContactId !== id) {
      const startIdx = filteredContacts.findIndex(c => c.id === lastSelectedContactId);
      const endIdx = filteredContacts.findIndex(c => c.id === id);
      if (startIdx !== -1 && endIdx !== -1) {
        const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
        for (let i = from; i <= to; i++) {
          const itemId = filteredContacts[i].id;
          if (shouldSelect) newSelection.add(itemId);
          else newSelection.delete(itemId);
        }
        window.getSelection()?.removeAllRanges();
        setSelectedContacts(newSelection);
        setLastSelectedContactId(id);
        return;
      }
    }

    if (shouldSelect) newSelection.add(id);
    else newSelection.delete(id);
    setSelectedContacts(newSelection);
    setLastSelectedContactId(id);
  };

  const toggleAllFilteredContacts = () => {
    if (selectedContacts.size === filteredContacts.length && filteredContacts.length > 0) {
      setSelectedContacts(new Set());
      setLastSelectedContactId(null);
    } else {
      setSelectedContacts(new Set(filteredContacts.map(c => c.id)));
    }
  };

  const togglePageContacts = () => {
    const pageIds = paginatedContacts.map(c => c.id);
    const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedContacts.has(id));
    const next = new Set(selectedContacts);
    if (allPageSelected) {
      pageIds.forEach(id => next.delete(id));
    } else {
      pageIds.forEach(id => next.add(id));
      if (pageIds.length > 0) setLastSelectedContactId(pageIds[pageIds.length - 1]);
    }
    setSelectedContacts(next);
  };

  const addBatchToSelection = (
    items: { id: string }[],
    currentSelected: Set<string>,
    setSelected: React.Dispatch<React.SetStateAction<Set<string>>>,
    setLastId: React.Dispatch<React.SetStateAction<string | null>>,
    count: number,
    startOffset: number = 0
  ) => {
    const next = new Set(currentSelected);
    let added = 0;
    let lastAddedId: string | null = null;
    // Start searching from startOffset (e.g. current page start), then wrap or continue through full list
    for (let i = startOffset; i < items.length && added < count; i++) {
      if (!next.has(items[i].id)) {
        next.add(items[i].id);
        lastAddedId = items[i].id;
        added++;
      }
    }
    for (let i = 0; i < startOffset && added < count; i++) {
      if (!next.has(items[i].id)) {
        next.add(items[i].id);
        lastAddedId = items[i].id;
        added++;
      }
    }
    setSelected(next);
    if (lastAddedId) setLastId(lastAddedId);
  };

  const handleBulkSubmit = async (templates: BulkActivityTemplate[]) => {
    try {
      if (activeTab === 'contacts') {
        await api.post('/activities/bulk-create', {
          contactIds: Array.from(selectedContacts),
          activities: templates
        });
      } else {
        await api.post('/activities/bulk-create', {
          accountIds: Array.from(selectedAccounts),
          activities: templates
        });
      }
      showNotification('Actividades generadas exitosamente');
      setShowBulkActivityModal(false);
      toggleBulkSelectionMode();
      fetchData();
    } catch (error: any) {
      showNotification(error?.response?.data?.message || 'Error al generar actividades', 'error');
    }
  };

  const toggleBulkSelectionModeActivities = () => {
    setIsBulkSelectionModeActivities(prev => !prev);
    setSelectedActivities(new Set());
    setLastSelectedActivityId(null);
  };

  const toggleActivitySelection = (id: string, shiftKey: boolean = false) => {
    const next = new Set(selectedActivities);
    const shouldSelect = !next.has(id);

    if (shiftKey && lastSelectedActivityId && lastSelectedActivityId !== id) {
      const startIdx = filteredActivities.findIndex(a => a.id === lastSelectedActivityId);
      const endIdx = filteredActivities.findIndex(a => a.id === id);
      if (startIdx !== -1 && endIdx !== -1) {
        const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
        for (let i = from; i <= to; i++) {
          const itemId = filteredActivities[i].id;
          if (shouldSelect) next.add(itemId);
          else next.delete(itemId);
        }
        window.getSelection()?.removeAllRanges();
        setSelectedActivities(next);
        setLastSelectedActivityId(id);
        return;
      }
    }

    if (shouldSelect) next.add(id);
    else next.delete(id);
    setSelectedActivities(next);
    setLastSelectedActivityId(id);
  };

  const toggleAllFilteredActivities = () => {
    if (selectedActivities.size === filteredActivities.length && filteredActivities.length > 0) {
      setSelectedActivities(new Set());
      setLastSelectedActivityId(null);
    } else {
      setSelectedActivities(new Set(filteredActivities.map(a => a.id)));
    }
  };

  const handleBulkReschedule = async (options: { mode: 'fixed' | 'shift'; plannedDate?: string; shiftDays?: number }) => {
    try {
      const ids = Array.from(selectedActivities);
      const updates = options.mode === 'shift' 
        ? { shiftDays: options.shiftDays } 
        : { plannedDate: options.plannedDate };
      await activitiesService.bulkUpdate(ids, updates);
      showNotification(`${ids.length} ${ids.length === 1 ? 'actividad reagendada' : 'actividades reagendadas'} con éxito`);
      setShowBulkRescheduleModal(false);
      setSelectedActivities(new Set());
      setIsBulkSelectionModeActivities(false);
      fetchData();
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al reagendar actividades', 'error');
    }
  };

  const handleBulkEditActivities = async (updates: any) => {
    try {
      const ids = Array.from(selectedActivities);
      await activitiesService.bulkUpdate(ids, updates);
      showNotification(`${ids.length} ${ids.length === 1 ? 'actividad actualizada' : 'actividades actualizadas'} con éxito`);
      setShowBulkEditActivitiesModal(false);
      setSelectedActivities(new Set());
      setIsBulkSelectionModeActivities(false);
      fetchData();
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al actualizar actividades', 'error');
    }
  };

  const handleBulkDeleteActivities = async () => {
    try {
      const ids = Array.from(selectedActivities);
      await activitiesService.bulkDelete(ids);
      showNotification(`${ids.length} ${ids.length === 1 ? 'actividad eliminada' : 'actividades eliminadas'} con éxito`);
      setShowBulkDeleteConfirmModal(false);
      setSelectedActivities(new Set());
      setIsBulkSelectionModeActivities(false);
      fetchData();
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al eliminar actividades', 'error');
    }
  };
  
  // Form State
  const [editingAccount, setEditingAccount] = useState<Partial<Account> | null>(null);
  const [editingContact, setEditingContact] = useState<Partial<Contact> | null>(null);
  const [editingActivity, setEditingActivity] = useState<Partial<Activity> | null>(null);
  const [editingDeal, setEditingDeal] = useState<Partial<Deal> | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const existingSectors = sectorsList.length > 0 
    ? sectorsList.map(s => s.name)
    : Array.from(new Set([
        ...accounts.map(a => a.sector),
        ...contacts.map(c => c.account?.sector)
      ].filter(Boolean))) as string[];

  // Fetch Data
  const fetchData = async (silent: boolean = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    setError('');
    try {
      const search = debouncedSearchQuery || undefined;
      
      const dealsParams = { search, ...debouncedDealsFilters } as any;
        if (dealsParams.amountMin) dealsParams.amountMin = Number(dealsParams.amountMin);
        if (dealsParams.amountMax) dealsParams.amountMax = Number(dealsParams.amountMax);
        if (dealsParams.startDate) dealsParams.startDate += 'T00:00:00.000Z';
        if (dealsParams.endDate) dealsParams.endDate += 'T23:59:59.999Z';
        if (dealsParams.closeDateFrom) dealsParams.closeDateFrom += 'T00:00:00.000Z';
        if (dealsParams.closeDateTo) dealsParams.closeDateTo += 'T23:59:59.999Z';
        
        const actParams = { search, ...debouncedActivitiesFilters } as any;
        // 'CALL' y 'LLAMADA' conviven en base de datos; filtramos ambos en memoria para no perder registros
        if (actParams.activityType === ActivityType.CALL || actParams.activityType === ActivityType.LLAMADA) {
          delete actParams.activityType;
        }
        if (actParams.startDate) { actParams.startDate = actParams.startDate + 'T00:00:00.000Z'; }
        if (actParams.endDate) { actParams.endDate = actParams.endDate + 'T23:59:59.999Z'; }
        if (actParams.completedAtFrom) { actParams.completedAtFrom = actParams.completedAtFrom + 'T00:00:00.000Z'; }
        if (actParams.completedAtTo) { actParams.completedAtTo = actParams.completedAtTo + 'T23:59:59.999Z'; }
        if (actParams.plannedDateFrom) { actParams.plannedDateFrom = actParams.plannedDateFrom + 'T00:00:00.000Z'; }
        if (actParams.plannedDateTo) { actParams.plannedDateTo = actParams.plannedDateTo + 'T23:59:59.999Z'; }

        const accParams = { 
          search: debouncedSearchQuery, 
          ...debouncedAccountsFilters,
          sectors: (debouncedAccountsFilters.sectors && debouncedAccountsFilters.sectors.length > 0) ? debouncedAccountsFilters.sectors.join(',') : (debouncedAccountsFilters.sector || undefined)
        } as any;
        if (accParams.startDate) accParams.startDate += 'T00:00:00.000Z';
        if (accParams.endDate) accParams.endDate += 'T23:59:59.999Z';

        const conParams = { 
          search, 
          ...debouncedContactsFilters,
          sectors: (debouncedContactsFilters.sectors && debouncedContactsFilters.sectors.length > 0) ? debouncedContactsFilters.sectors.join(',') : (debouncedContactsFilters.sector || undefined)
        } as any;
        if (conParams.startDate) conParams.startDate += 'T00:00:00.000Z';
        if (conParams.endDate) conParams.endDate += 'T23:59:59.999Z';

        const [accountsData, contactsData, activitiesData, dealsData, usersData, businessLinesRes, projectsData, sectorsData] = await Promise.all([
          accountsService.getAll(accParams),
          contactsService.getAll(conParams),
          activitiesService.getAll(actParams),
          dealsService.getAll(dealsParams),
          usersService.getUsers(),
          api.get('/business-lines').catch(() => ({ data: [] })),
          projectsService.getAll(),
          sectorsService.getAll().catch(() => [])
        ]);
        setAccounts(accountsData);
        setContacts(contactsData);
        setActivities(activitiesData);
        setDeals(dealsData);
        setUsers(usersData.data || []);
        setBusinessLines(businessLinesRes.data || []);
        setProjects(projectsData || []);
        if (sectorsData && Array.isArray(sectorsData) && sectorsData.length > 0) {
          setSectorsList(sectorsData);
        }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Error al obtener los datos del CRM');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const handleSortAccounts = (field: string) => {
    setAccountsFilters(prev => ({
      ...prev,
      orderBy: field,
      orderDir: prev.orderBy === field && prev.orderDir === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleSortContacts = (field: string) => {
    setContactsFilters(prev => ({
      ...prev,
      orderBy: field,
      orderDir: prev.orderBy === field && prev.orderDir === 'asc' ? 'asc' : 'desc'
    }));
  };

  useEffect(() => {
    fetchData();
    const intervalId = setInterval(() => {
      fetchData(true);
    }, 60000); // Sincronización automática silenciosa cada minuto
    return () => clearInterval(intervalId);
  }, [debouncedSearchQuery, debouncedAccountsFilters, debouncedContactsFilters, debouncedDealsFilters, debouncedActivitiesFilters]);

  useEffect(() => {
    if (viewingDeal) {
      activitiesService.getAll({ dealId: viewingDeal.id })
        .then(setDealActivities)
        .catch(console.error);
    } else {
      setDealActivities([]);
    }
  }, [viewingDeal]);

  useEffect(() => {
    if (highlightedDealId) {
      let attempts = 0;
      const interval = setInterval(() => {
        const el = document.getElementById(`deal-card-${highlightedDealId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
          clearInterval(interval);
        }
        attempts++;
        if (attempts >= 10) clearInterval(interval);
      }, 100);
      return () => clearInterval(interval);
    }
  }, [highlightedDealId, activeTab, dealsView]);

  useEffect(() => {
    if (highlightedContactId) {
      let attempts = 0;
      const interval = setInterval(() => {
        const el = document.getElementById(`contact-row-${highlightedContactId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          clearInterval(interval);
        }
        attempts++;
        if (attempts >= 15) clearInterval(interval);
      }, 100);
      return () => clearInterval(interval);
    }
  }, [highlightedContactId, activeTab, contactsPage]);

  useEffect(() => {
    if (highlightedAccountId) {
      let attempts = 0;
      const interval = setInterval(() => {
        const el = document.getElementById(`account-row-${highlightedAccountId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          clearInterval(interval);
        }
        attempts++;
        if (attempts >= 15) clearInterval(interval);
      }, 100);
      return () => clearInterval(interval);
    }
  }, [highlightedAccountId, activeTab, accountsPage]);

  const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
    if (type === 'success') {
      setSuccess(msg);
      setTimeout(() => setSuccess(''), 4000);
    } else {
      setError(msg);
      setTimeout(() => setError(''), 5000);
    }
  };

  // --- Handlers para Accounts ---
  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount?.name) return;
    
    setIsSubmitting(true);
    try {
              const payload: Partial<Account> = {
          name: editingAccount.name,
          cif: editingAccount.cif || undefined,
          sector: editingAccount.sector || undefined,
          email: editingAccount.email || undefined,
          phone: editingAccount.phone || undefined,
          city: editingAccount.city || undefined,
          filial: editingAccount.filial || undefined,
          notes: editingAccount.notes || undefined,
        };

      if (editingAccount.id) {
        await accountsService.update(editingAccount.id, payload);
        showNotification('Empresa actualizada correctamente');
      } else {
        await accountsService.create(payload);
        showNotification('Empresa creada correctamente');
      }
      setShowAccountModal(false);
      setEditingAccount(null);
      fetchData();
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al guardar empresa', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Handlers para Contacts ---
  const [inlineContactEdit, setInlineContactEdit] = useState<{
    contactId: string;
    field: 'phone' | 'email';
    value: string;
  } | null>(null);
  const [isSavingInlineContact, setIsSavingInlineContact] = useState(false);

  const handleSaveInlineContactField = async () => {
    if (!inlineContactEdit) return;
    const { contactId, field, value } = inlineContactEdit;
    const trimmed = value.trim();
    setIsSavingInlineContact(true);
    try {
      await contactsService.update(contactId, { [field]: trimmed || undefined });
      // Optimistically update contacts and activities in memory so the table updates immediately
      setContacts(prev =>
        prev.map(c => (c.id === contactId ? { ...c, [field]: trimmed || null } : c))
      );
      setActivities(prev =>
        prev.map(a =>
          a.contactId === contactId && a.contact
            ? { ...a, contact: { ...a.contact, [field]: trimmed || null } }
            : a
        )
      );
      toast.success(field === 'phone' ? 'Teléfono actualizado' : 'Email actualizado');
      setInlineContactEdit(null);
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al actualizar el contacto', 'error');
    } finally {
      setIsSavingInlineContact(false);
    }
  };

  const handleOpenEditContactFromActivity = (act: Activity) => {
    const contactId = act.contactId || (act.contact as any)?.id;
    const fullContact = contacts.find(c => c.id === contactId);
    if (fullContact) {
      setEditingContact(fullContact);
      setShowContactModal(true);
    } else if (act.contact && contactId) {
      setEditingContact({
        id: contactId,
        accountId: act.accountId,
        name: act.contact.name || '',
        email: act.contact.email || '',
        phone: act.contact.phone || '',
        position: act.contact.position || '',
      });
      setShowContactModal(true);
    } else {
      setEditingContact({
        accountId: act.accountId,
        name: '',
        email: '',
        phone: '',
        position: '',
      });
      setShowContactModal(true);
    }
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact?.accountId) {
      showNotification('Debes seleccionar una Empresa asociada', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        accountId: editingContact.accountId,
        name: editingContact.name?.trim() || undefined,
        email: editingContact.email?.trim() || undefined,
        phone: editingContact.phone?.trim() || undefined,
        position: editingContact.position?.trim() || undefined,
        notes: editingContact.notes?.trim() || undefined,
      };

      if (editingContact.id) {
        await contactsService.update(editingContact.id, payload);
        showNotification('Contacto actualizado correctamente');
      } else {
        await contactsService.create(payload);
        showNotification('Contacto creado correctamente');
      }
      setShowContactModal(false);
      setEditingContact(null);
      fetchData();
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al guardar contacto', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Handlers para Activities ---
  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingActivity?.subject || !editingActivity?.activityType || !editingActivity?.accountId) {
      showNotification('Faltan campos obligatorios', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Partial<Activity> = {
        subject: editingActivity.subject,
        activityType: editingActivity.activityType,
        accountId: editingActivity.accountId,
        contactId: editingActivity.contactId || null,
        dealId: editingActivity.dealId || null,
        userId: editingActivity.userId || null,
        parentActivityId: editingActivity.parentActivityId || null,
        result: editingActivity.result || null,
        notes: editingActivity.notes || null,
        plannedDate: editingActivity.plannedDate || null,
        completedAt: editingActivity.completedAt || null,
      };

      if (editingActivity.id) {
        await activitiesService.update(editingActivity.id, payload);
        showNotification('Actividad actualizada correctamente');
      } else {
        await activitiesService.create(payload);
        showNotification('Actividad creada correctamente');
      }
      setShowActivityModal(false);
      setEditingActivity(null);
      fetchData();
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al guardar actividad', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Handlers para Deals ---
  const handleSaveDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDeal?.name || !editingDeal?.accountId || !editingDeal?.stage) {
      showNotification('Faltan campos obligatorios', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Partial<Deal> = {
        name: editingDeal.name,
        accountId: editingDeal.accountId,
        contactId: editingDeal.contactId || null,
        stage: editingDeal.stage,
        amount: editingDeal.amount || null,
        closeDate: editingDeal.closeDate || null,
        probability: editingDeal.probability !== undefined ? editingDeal.probability : null,
        businessLineId: editingDeal.businessLineId || null,
        userId: editingDeal.userId || null,
      };

      let savedDealId = editingDeal.id;

      if (editingDeal.id) {
        await dealsService.update(editingDeal.id, payload);
        showNotification('Negocio actualizado correctamente');
      } else {
        const newDeal = await dealsService.create(payload);
        savedDealId = newDeal.id;
        if (creatingDealForActivityId) {
          await activitiesService.update(creatingDealForActivityId, { dealId: newDeal.id });
        }
        showNotification('Negocio creado correctamente');
      }

      if (payload.stage === DealStage.WON && savedDealId) {
        const createProject = window.confirm('Este negocio ha sido marcado como Ganado. Â¿Desea crear un proyecto para este negocio?');
        if (createProject) {
          try {
            await projectsService.createFromDeal(savedDealId);
            showNotification('Proyecto creado exitosamente');
          } catch (err: any) {
            showNotification(err?.response?.data?.message || 'Error al crear el proyecto', 'error');
          }
        }
      }

      setShowDealModal(false);
      setEditingDeal(null);
      setCreatingDealForActivityId(null);
      fetchData();
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al guardar negocio', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDealDrop = async (dealId: string, newStage: DealStage) => {
    try {
      // Optimistic update
      setDeals(prev => prev.map(d => d.id === dealId ? { ...d, stage: newStage } : d));
      await dealsService.update(dealId, { stage: newStage });
    } catch (err) {
      showNotification('Error al mover el negocio', 'error');
      fetchData(); // revert
    }
  };

  // --- Deletions ---
  const handleDeleteConfirm = async () => {
    if (!deletingId) return;
    
    setIsSubmitting(true);
    try {
      if (deletingId.type === 'account') {
        await accountsService.delete(deletingId.id);
        showNotification('Empresa eliminada permanentemente');
      } else if (deletingId.type === 'contact') {
        await contactsService.delete(deletingId.id);
        showNotification('Contacto eliminado permanentemente');
      } else if (deletingId.type === 'activity') {
        await activitiesService.delete(deletingId.id);
        showNotification('Actividad eliminada permanentemente');
      } else if (deletingId.type === 'deal') {
        await dealsService.delete(deletingId.id);
        showNotification('Negocio eliminado permanentemente');
        if (viewingDeal?.id === deletingId.id) setViewingDeal(null);
      }
      setDeletingId(null);
      fetchData();
    } catch (err: any) {
      showNotification(err?.response?.data?.message || 'Error al eliminar', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filters (Ahora con búsqueda instantánea en memoria mientras sincroniza el Backend)
  const filteredAccounts = accounts.filter(acc => {
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const qDigits = searchQuery.replace(/\D/g, '');
      const matchName = acc.name?.toLowerCase().includes(q);
      const matchCif = acc.cif?.toLowerCase().includes(q);
      const matchEmail = acc.email?.toLowerCase().includes(q);
      const matchCity = acc.city?.toLowerCase().includes(q);
      const matchSector = acc.sector?.toLowerCase().includes(q);
      const matchNotes = acc.notes?.toLowerCase().includes(q);
      const matchPhone = acc.phone && (
        acc.phone.toLowerCase().includes(q) || 
        (qDigits.length >= 3 && acc.phone.replace(/\D/g, '').includes(qDigits))
      );
      const matchContact = acc.contacts?.some(c => 
        c.name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.position?.toLowerCase().includes(q) ||
        (c.phone && (c.phone.toLowerCase().includes(q) || (qDigits.length >= 3 && c.phone.replace(/\D/g, '').includes(qDigits))))
      );

      if (!matchName && !matchCif && !matchEmail && !matchCity && !matchSector && !matchNotes && !matchPhone && !matchContact) {
        return false;
      }
    }
    if (accountsFilters.name && accountsFilters.name.trim()) {
      if (!(acc.name || '').toLowerCase().includes(accountsFilters.name.trim().toLowerCase())) return false;
    }
    if (accountsFilters.cif && accountsFilters.cif.trim()) {
      if (!(acc.cif || '').toLowerCase().includes(accountsFilters.cif.trim().toLowerCase())) return false;
    }
    if (accountsFilters.city && accountsFilters.city.trim()) {
      if (!(acc.city || '').toLowerCase().includes(accountsFilters.city.trim().toLowerCase())) return false;
    }
    if (accountsFilters.email && accountsFilters.email.trim()) {
      if (!(acc.email || '').toLowerCase().includes(accountsFilters.email.trim().toLowerCase())) return false;
    }
    if (accountsFilters.phone && accountsFilters.phone.trim()) {
      const qPhone = accountsFilters.phone.trim().toLowerCase();
      const qDigits = accountsFilters.phone.replace(/\D/g, '');
      const accPhone = (acc.phone || '').toLowerCase();
      const accDigits = (acc.phone || '').replace(/\D/g, '');
      if (!accPhone.includes(qPhone) && !(qDigits.length >= 3 && accDigits.includes(qDigits))) return false;
    }
    if (accountsFilters.startDate) {
      const createdT = new Date(acc.createdAt).getTime();
      const [y, m, d] = accountsFilters.startDate.split('-').map(Number);
      if (createdT < new Date(y, m - 1, d, 0, 0, 0, 0).getTime()) return false;
    }
    if (accountsFilters.endDate) {
      const createdT = new Date(acc.createdAt).getTime();
      const [y, m, d] = accountsFilters.endDate.split('-').map(Number);
      if (createdT > new Date(y, m - 1, d, 23, 59, 59, 999).getTime()) return false;
    }
    if (accountsFilters.sectors && accountsFilters.sectors.length > 0) {
      const accSector = (acc.sector || '').trim().toLowerCase();
      if (!accountsFilters.sectors.some(s => s.trim().toLowerCase() === accSector)) {
        return false;
      }
    } else if (accountsFilters.sector && accountsFilters.sector.trim()) {
      const targetSector = accountsFilters.sector.trim().toLowerCase();
      const accSector = (acc.sector || '').trim().toLowerCase();
      if (!accSector.includes(targetSector)) return false;
    }
    if (accountsFilters.activityStatus && accountsFilters.activityStatus !== 'ALL') {
      const accActivities = activities.filter(a => a.accountId === acc.id);
      if (accountsFilters.activityStatus === 'NO_ACTIVITIES') {
        return accActivities.length === 0;
      }
      if (accountsFilters.activityStatus === 'PLANNED') {
        return accActivities.some(a => a.status === ActivityStatus.PLANNED && !a.completedAt);
      }
      if (accountsFilters.activityStatus === 'COMPLETED') {
        return accActivities.some(a => a.status === ActivityStatus.COMPLETED || !!a.completedAt);
      }
    }
    return true;
  });

  const filteredContacts = contacts.filter(contact => {
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const qDigits = searchQuery.replace(/\D/g, '');
      const matchName = contact.name?.toLowerCase().includes(q);
      const matchEmail = contact.email?.toLowerCase().includes(q);
      const matchPosition = contact.position?.toLowerCase().includes(q);
      const matchNotes = contact.notes?.toLowerCase().includes(q);
      const matchPhone = contact.phone && (
        contact.phone.toLowerCase().includes(q) || 
        (qDigits.length >= 3 && contact.phone.replace(/\D/g, '').includes(qDigits))
      );
      const matchAccountName = contact.account?.name?.toLowerCase().includes(q);
      const matchAccountCif = contact.account?.cif?.toLowerCase().includes(q);
      const matchAccountEmail = contact.account?.email?.toLowerCase().includes(q);
      const matchAccountCity = contact.account?.city?.toLowerCase().includes(q);
      const matchAccountPhone = contact.account?.phone && (
        contact.account.phone.toLowerCase().includes(q) ||
        (qDigits.length >= 3 && contact.account.phone.replace(/\D/g, '').includes(qDigits))
      );

      if (!matchName && !matchEmail && !matchPhone && !matchPosition && !matchNotes && !matchAccountName && !matchAccountCif && !matchAccountEmail && !matchAccountCity && !matchAccountPhone) {
        return false;
      }
    }
    if (contactsFilters.name && contactsFilters.name.trim()) {
      if (!(contact.name || '').toLowerCase().includes(contactsFilters.name.trim().toLowerCase())) return false;
    }
    if (contactsFilters.email && contactsFilters.email.trim()) {
      if (!(contact.email || '').toLowerCase().includes(contactsFilters.email.trim().toLowerCase())) return false;
    }
    if (contactsFilters.phone && contactsFilters.phone.trim()) {
      const qPhone = contactsFilters.phone.trim().toLowerCase();
      const qDigits = contactsFilters.phone.replace(/\D/g, '');
      const cPhone = (contact.phone || '').toLowerCase();
      const cDigits = (contact.phone || '').replace(/\D/g, '');
      if (!cPhone.includes(qPhone) && !(qDigits.length >= 3 && cDigits.includes(qDigits))) return false;
    }
    if (contactsFilters.accountId && contactsFilters.accountId !== 'ALL') {
      if (contact.accountId !== contactsFilters.accountId) return false;
    }
    if (contactsFilters.position && contactsFilters.position.trim()) {
      if (!(contact.position || '').toLowerCase().includes(contactsFilters.position.trim().toLowerCase())) return false;
    }
    if (contactsFilters.startDate) {
      const createdT = new Date(contact.createdAt).getTime();
      const [y, m, d] = contactsFilters.startDate.split('-').map(Number);
      if (createdT < new Date(y, m - 1, d, 0, 0, 0, 0).getTime()) return false;
    }
    if (contactsFilters.endDate) {
      const createdT = new Date(contact.createdAt).getTime();
      const [y, m, d] = contactsFilters.endDate.split('-').map(Number);
      if (createdT > new Date(y, m - 1, d, 23, 59, 59, 999).getTime()) return false;
    }
    if (contactsFilters.sectors && contactsFilters.sectors.length > 0) {
      const contactSector = (contact.account?.sector || '').trim().toLowerCase();
      if (!contactsFilters.sectors.some(s => s.trim().toLowerCase() === contactSector)) {
        return false;
      }
    } else if (contactsFilters.sector && contactsFilters.sector.trim()) {
      const targetSector = contactsFilters.sector.trim().toLowerCase();
      const accountSector = (contact.account?.sector || '').trim().toLowerCase();
      if (!accountSector.includes(targetSector)) {
        return false;
      }
    }
    if (contactsFilters.activityStatus && contactsFilters.activityStatus !== 'ALL') {
      const contactActivities = activities.filter(a => a.contactId === contact.id);
      if (contactsFilters.activityStatus === 'NO_ACTIVITIES') {
        return contactActivities.length === 0;
      }
      if (contactsFilters.activityStatus === 'PLANNED') {
        return contactActivities.some(a => a.status === ActivityStatus.PLANNED && !a.completedAt);
      }
      if ( contactsFilters.activityStatus === 'COMPLETED') {
        return contactActivities.some(a => a.status === ActivityStatus.COMPLETED || !!a.completedAt);
      }
    }
    if (contactsFilters.commercialStatus && contactsFilters.commercialStatus !== 'ALL') {
      const statusInfo = getContactCommercialStatus(contact, deals, activities);
      if (contactsFilters.commercialStatus === 'ONLY_PROSPECTS' && statusInfo.status !== 'PROSPECT') {
        return false;
      }
      if (contactsFilters.commercialStatus === 'ONLY_CLIENTS' && statusInfo.status !== 'CLIENT') {
        return false;
      }
      if (contactsFilters.commercialStatus === 'ONLY_DO_NOT_CALL' && statusInfo.status !== 'DO_NOT_CALL') {
        return false;
      }
    }
    return true;
  });

  let filteredActivities = activities;

  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = searchQuery.replace(/\D/g, '');
    filteredActivities = filteredActivities.filter(a => {
      if (a.subject?.toLowerCase().includes(q)) return true;
      if (a.notes?.toLowerCase().includes(q)) return true;
      if (a.deal?.name?.toLowerCase().includes(q)) return true;
      if (a.user?.name?.toLowerCase().includes(q)) return true;
      if (a.user?.email?.toLowerCase().includes(q)) return true;

      // Contact matching: name, email, phone, position
      if (a.contact) {
        if (a.contact.name?.toLowerCase().includes(q)) return true;
        if (a.contact.email?.toLowerCase().includes(q)) return true;
        if (a.contact.position?.toLowerCase().includes(q)) return true;
        if (a.contact.phone) {
          if (a.contact.phone.toLowerCase().includes(q)) return true;
          if (qDigits.length >= 3 && a.contact.phone.replace(/\D/g, '').includes(qDigits)) return true;
        }
      }

      // Account matching: name, email, phone, cif
      if (a.account) {
        if (a.account.name?.toLowerCase().includes(q)) return true;
        if (a.account.email?.toLowerCase().includes(q)) return true;
        if (a.account.cif?.toLowerCase().includes(q)) return true;
        if (a.account.phone) {
          if (a.account.phone.toLowerCase().includes(q)) return true;
          if (qDigits.length >= 3 && a.account.phone.replace(/\D/g, '').includes(qDigits)) return true;
        }
      }

      return false;
    });
  }

  let filteredDeals = deals;
  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = searchQuery.replace(/\D/g, '');
    filteredDeals = filteredDeals.filter(d => {
      if (d.name?.toLowerCase().includes(q)) return true;
      if (d.description?.toLowerCase().includes(q)) return true;
      if (d.account?.name?.toLowerCase().includes(q)) return true;
      if (d.account?.email?.toLowerCase().includes(q)) return true;
      if (d.account?.phone && (d.account.phone.toLowerCase().includes(q) || (qDigits.length >= 3 && d.account.phone.replace(/\D/g, '').includes(qDigits)))) return true;
      if (d.contact?.name?.toLowerCase().includes(q)) return true;
      if (d.contact?.email?.toLowerCase().includes(q)) return true;
      if (d.contact?.phone && (d.contact.phone.toLowerCase().includes(q) || (qDigits.length >= 3 && d.contact.phone.replace(/\D/g, '').includes(qDigits)))) return true;
      return false;
    });
  }

  const hasCompletionOrResultFilter = Boolean(
    activitiesFilters.result ||
    activitiesFilters.completedAtFrom ||
    activitiesFilters.completedAtTo
  );

  if (dashboardActivityStatusFilter === 'PLANNED' && !hasCompletionOrResultFilter) {
    filteredActivities = filteredActivities.filter(a => a.status === ActivityStatus.PLANNED && !a.completedAt);
  } else if (dashboardActivityStatusFilter === 'COMPLETED') {
    filteredActivities = filteredActivities.filter(a => a.status === ActivityStatus.COMPLETED || !!a.completedAt || !!a.result);
  }
  if (dashboardActivityUserFilter !== 'ALL') {
    filteredActivities = filteredActivities.filter(a => a.userId === dashboardActivityUserFilter);
  }
  if (dashboardActivityAccountFilter !== 'ALL') {
    filteredActivities = filteredActivities.filter(a => a.accountId === dashboardActivityAccountFilter);
  }
  if (dashboardActivityContactFilter !== 'ALL') {
    filteredActivities = filteredActivities.filter(a => a.contactId === dashboardActivityContactFilter);
  }
  if (activitiesFilters.activityType) {
    filteredActivities = filteredActivities.filter(a => {
      if (activitiesFilters.activityType === ActivityType.CALL || activitiesFilters.activityType === ActivityType.LLAMADA) {
        return a.activityType === ActivityType.CALL || a.activityType === ActivityType.LLAMADA;
      }
      return a.activityType === activitiesFilters.activityType;
    });
  }
  if (activitiesFilters.result) {
    filteredActivities = filteredActivities.filter(a => a.result === activitiesFilters.result);
  }
  if (activitiesFilters.startDate) {
    const [y, m, d] = activitiesFilters.startDate.split('-').map(Number);
    const fromT = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    filteredActivities = filteredActivities.filter(a => a.createdAt && new Date(a.createdAt).getTime() >= fromT);
  }
  if (activitiesFilters.endDate) {
    const [y, m, d] = activitiesFilters.endDate.split('-').map(Number);
    const toT = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
    filteredActivities = filteredActivities.filter(a => a.createdAt && new Date(a.createdAt).getTime() <= toT);
  }
  if (activitiesFilters.completedAtFrom) {
    const [y, m, d] = activitiesFilters.completedAtFrom.split('-').map(Number);
    const fromT = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    filteredActivities = filteredActivities.filter(a => {
      const compDate = a.completedAt || (a.status === ActivityStatus.COMPLETED ? a.updatedAt : null);
      return compDate && new Date(compDate).getTime() >= fromT;
    });
  }
  if (activitiesFilters.completedAtTo) {
    const [y, m, d] = activitiesFilters.completedAtTo.split('-').map(Number);
    const toT = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
    filteredActivities = filteredActivities.filter(a => {
      const compDate = a.completedAt || (a.status === ActivityStatus.COMPLETED ? a.updatedAt : null);
      return compDate && new Date(compDate).getTime() <= toT;
    });
  }
  if (dashboardActivityDateFilter !== 'ALL') {
    const now = new Date();
    const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const today1 = today0 + 86400000 - 1;
    const tomorrow0 = today0 + 86400000;
    const tomorrow1 = tomorrow0 + 86400000 - 1;
    const week1 = today0 + 7 * 86400000 - 1;

    filteredActivities = filteredActivities.filter(a => {
      if (!a.plannedDate) return false;
      const t = new Date(a.plannedDate).getTime();
      if (dashboardActivityDateFilter === 'TODAY' && (t < today0 || t > today1)) return false;
      if (dashboardActivityDateFilter === 'TOMORROW' && (t < tomorrow0 || t > tomorrow1)) return false;
      if (dashboardActivityDateFilter === 'OVERDUE' && t >= today0) return false;
      if (dashboardActivityDateFilter === 'WEEK' && (t < today0 || t > week1)) return false;
      if (dashboardActivityDateFilter === 'RANGE') {
        if (dashboardActivityRangeFrom) {
          const [y, m, d] = dashboardActivityRangeFrom.split('-').map(Number);
          if (t < new Date(y, m - 1, d, 0, 0, 0, 0).getTime()) return false;
        }
        if (dashboardActivityRangeTo) {
          const [y, m, d] = dashboardActivityRangeTo.split('-').map(Number);
          if (t > new Date(y, m - 1, d, 23, 59, 59, 999).getTime()) return false;
        }
        if (!dashboardActivityRangeFrom && !dashboardActivityRangeTo) return false;
      }
      return true;
    });
  }
  if (dashboardActivityBusinessLineFilter !== 'ALL') {
    filteredActivities = filteredActivities.filter(a => a.deal?.businessLineId === dashboardActivityBusinessLineFilter);
  }

  
    if (dashboardActivitySort === 'PLANNED_ASC') {
      filteredActivities.sort((a, b) => {
        if (!a.plannedDate && !b.plannedDate) return 0;
        if (!a.plannedDate) return 1;
        if (!b.plannedDate) return -1;
        return new Date(a.plannedDate).getTime() - new Date(b.plannedDate).getTime();
      });
    } else if (dashboardActivitySort === 'PLANNED_DESC') {
      filteredActivities.sort((a, b) => {
        if (!a.plannedDate && !b.plannedDate) return 0;
        if (!a.plannedDate) return 1;
        if (!b.plannedDate) return -1;
        return new Date(b.plannedDate).getTime() - new Date(a.plannedDate).getTime();
      });
    } else if (dashboardActivitySort === 'CREATED_DESC') {
      filteredActivities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (dashboardActivitySort === 'CREATED_ASC') {
      filteredActivities.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }

    const getActivityIcon = (type: ActivityType, size: number = 18) => {
    switch(type) {
      case ActivityType.CALL: 
      case ActivityType.LLAMADA: return <PhoneCall size={size} />;
      case ActivityType.EMAIL: return <Mail size={size} />;
      case ActivityType.TASK: return <CheckSquare size={size} />;
      case ActivityType.COTIZACION: return <FileText size={size} />;
      case ActivityType.REUNION_COMERCIAL:
      case ActivityType.REUNION_SEGUIMIENTO: return <Users size={size} />;
      default: return <Clock size={size} />;
    }
  };

  const getActivityTypeLabel = (type: ActivityType) => {
    switch(type) {
      case ActivityType.CALL: return 'Llamada';
      case ActivityType.LLAMADA: return 'Llamada';
      case ActivityType.EMAIL: return 'Email';
      case ActivityType.TASK: return 'Tarea';
      case ActivityType.REUNION_COMERCIAL: return 'Reunión C.';
      case ActivityType.REUNION_SEGUIMIENTO: return 'Reunión S.';
      case ActivityType.COTIZACION: return 'Cotización';
      case ActivityType.SEGUIMIENTO: return 'Seguimiento';
      default: return type ? type.replace(/_/g, ' ') : '';
    }
  };

  const getActivityResultLabel = (result: string) => {
    if ((result as ActivityResult) in ACTIVITY_RESULT_LABELS) {
      return ACTIVITY_RESULT_LABELS[result as ActivityResult];
    }
    return result ? result.replace(/_/g, ' ') : '';
  };

  const getActivityColor = (type: ActivityType) => {
    switch(type) {
      case ActivityType.CALL: return 'text-red-600 bg-red-100';
      case ActivityType.EMAIL: return 'text-blue-600 bg-blue-100';
      case ActivityType.TASK: return 'text-amber-600 bg-amber-100';
      default: return 'text-slate-600 bg-slate-100';
    }
  };

  const parsePlannedDate = (dateStr: string) => {
    if (dateStr.includes('T')) {
      return new Date(dateStr);
    }
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
    return new Date(dateStr);
  };

  const getActivityTimeStatus = (act: Activity): 'overdue' | 'today' | 'future' | 'completed' => {
    if (act.completedAt || act.status === 'COMPLETED') return 'completed';
    if (!act.plannedDate) return 'future';
    const planned = parsePlannedDate(act.plannedDate);
    if (isNaN(planned.getTime())) return 'future';

    const now = new Date();
    const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const today1 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
    const t = planned.getTime();
    if (t < today0) return 'overdue';
    if (t <= today1) return 'today';
    return 'future';
  };

  const getActivityColorTheme = (status: 'overdue' | 'today' | 'future' | 'completed', isExpanded: boolean) => {
    switch (status) {
      case 'overdue':
        return {
          unselectedRow: 'bg-red-50/35 hover:bg-red-50/60 border-b border-red-100/90',
          expandedRow: 'bg-red-50/50 relative z-10',
          firstCell: isExpanded 
            ? 'border-t-2 border-t-red-500 border-l-4 border-l-red-600 border-b border-b-red-200/80 bg-red-50/50' 
            : 'border-b border-red-100/90',
          midCell: isExpanded 
            ? 'border-t-2 border-t-red-500 border-b border-b-red-200/80 bg-red-50/50' 
            : 'border-b border-red-100/90',
          lastCell: isExpanded 
            ? 'border-t-2 border-t-red-500 border-r-2 border-r-red-500 border-b border-b-red-200/80 bg-red-50/50' 
            : 'bg-[#fff5f5] group-hover:bg-red-50/60 border-b border-red-100/90',
          drawerRow: 'bg-red-50/20',
          drawerTd: 'border-l-4 border-l-red-600 border-r-2 border-r-red-500 border-b-2 border-b-red-500 shadow-sm bg-red-50/15',
          drawerTitle: 'text-red-950',
          drawerIcon: 'text-red-600',
          drawerBadge: 'text-red-800 bg-red-100 border-red-300',
          drawerNotesCard: 'border-red-200 shadow-xs',
          iconBox: 'bg-red-100/80 text-red-700 border-red-300',
          dateBadge: 'text-xs font-bold text-red-800 bg-red-100/90 border border-red-300 px-2.5 py-0.5 rounded-md flex items-center gap-1.5 w-fit shadow-xs',
          dateIcon: 'text-red-600',
          datePrefix: 'Vencida'
        };
      case 'today':
        return {
          unselectedRow: 'bg-blue-50/35 hover:bg-blue-50/60 border-b border-blue-100/90',
          expandedRow: 'bg-blue-50/50 relative z-10',
          firstCell: isExpanded 
            ? 'border-t-2 border-t-blue-500 border-l-4 border-l-blue-600 border-b border-b-blue-200/80 bg-blue-50/50' 
            : 'border-b border-blue-100/90',
          midCell: isExpanded 
            ? 'border-t-2 border-t-blue-500 border-b border-b-blue-200/80 bg-blue-50/50' 
            : 'border-b border-blue-100/90',
          lastCell: isExpanded 
            ? 'border-t-2 border-t-blue-500 border-r-2 border-r-blue-500 border-b border-b-blue-200/80 bg-blue-50/50' 
            : 'bg-[#f4f8ff] group-hover:bg-blue-50/60 border-b border-blue-100/90',
          drawerRow: 'bg-blue-50/20',
          drawerTd: 'border-l-4 border-l-blue-600 border-r-2 border-r-blue-500 border-b-2 border-b-blue-500 shadow-sm bg-blue-50/15',
          drawerTitle: 'text-blue-950',
          drawerIcon: 'text-blue-600',
          drawerBadge: 'text-blue-800 bg-blue-100 border-blue-300',
          drawerNotesCard: 'border-blue-200 shadow-xs',
          iconBox: 'bg-blue-100/80 text-blue-700 border-blue-300',
          dateBadge: 'text-xs font-bold text-blue-800 bg-blue-100/90 border border-blue-300 px-2.5 py-0.5 rounded-md flex items-center gap-1.5 w-fit shadow-xs',
          dateIcon: 'text-blue-600',
          datePrefix: 'Hoy'
        };
      case 'completed':
        return {
          unselectedRow: 'hover:bg-emerald-50/30 border-b border-slate-100',
          expandedRow: 'bg-emerald-50/30 relative z-10',
          firstCell: isExpanded 
            ? 'border-t-2 border-t-emerald-500 border-l-4 border-l-emerald-600 border-b border-b-emerald-200 bg-emerald-50/30' 
            : 'border-b border-slate-100',
          midCell: isExpanded 
            ? 'border-t-2 border-t-emerald-500 border-b border-b-emerald-200 bg-emerald-50/30' 
            : 'border-b border-slate-100',
          lastCell: isExpanded 
            ? 'border-t-2 border-t-emerald-500 border-r-2 border-r-emerald-500 border-b border-b-emerald-200 bg-emerald-50/30' 
            : 'bg-[#f4fbf7] group-hover:bg-emerald-50/40 border-b border-slate-100',
          drawerRow: 'bg-emerald-50/15',
          drawerTd: 'border-l-4 border-l-emerald-600 border-r-2 border-r-emerald-500 border-b-2 border-b-emerald-500 shadow-sm bg-emerald-50/10',
          drawerTitle: 'text-emerald-950',
          drawerIcon: 'text-emerald-600',
          drawerBadge: 'text-emerald-800 bg-emerald-100 border-emerald-300',
          drawerNotesCard: 'border-emerald-200 shadow-xs',
          iconBox: 'bg-emerald-100/80 text-emerald-700 border-emerald-300',
          dateBadge: 'text-xs font-bold text-emerald-800 bg-emerald-100/90 border border-emerald-300 px-2.5 py-0.5 rounded-md flex items-center gap-1.5 w-fit shadow-xs',
          dateIcon: 'text-emerald-600',
          datePrefix: 'Completada'
        };
      case 'future':
      default:
        return {
          unselectedRow: 'hover:bg-slate-50/80 border-b border-slate-100',
          expandedRow: 'bg-slate-50/90 relative z-10',
          firstCell: isExpanded 
            ? 'border-t-2 border-t-slate-400 border-l-4 border-l-slate-600 border-b border-b-slate-200 bg-slate-50/80' 
            : 'border-b border-slate-100',
          midCell: isExpanded 
            ? 'border-t-2 border-t-slate-400 border-b border-b-slate-200 bg-slate-50/80' 
            : 'border-b border-slate-100',
          lastCell: isExpanded 
            ? 'border-t-2 border-t-slate-400 border-r-2 border-r-slate-400 border-b border-b-slate-200 bg-slate-50/80' 
            : 'bg-white group-hover:bg-slate-50 border-b border-slate-100',
          drawerRow: 'bg-slate-50/40',
          drawerTd: 'border-l-4 border-l-slate-600 border-r-2 border-r-slate-400 border-b-2 border-b-slate-400 shadow-sm bg-slate-50/25',
          drawerTitle: 'text-slate-800',
          drawerIcon: 'text-slate-500',
          drawerBadge: 'text-slate-700 bg-slate-100/90 border-slate-300',
          drawerNotesCard: 'border-slate-200 shadow-xs',
          iconBox: 'bg-slate-100 text-[#001c3a] border-slate-200/60',
          dateBadge: 'text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md flex items-center gap-1.5 w-fit',
          dateIcon: 'text-slate-400',
          datePrefix: 'Planeada'
        };
    }
  };

  // --- Handlers para Quick Complete Activity ---
  const handleCompleteActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingActivity || !completingResult) {
      showNotification('Debes seleccionar un resultado para completar la actividad', 'error');
      return;
    }
    
    setIsSubmitting(true);
    try {
      // 1. Completar la actividad actual
      const completePayload = {
        ...completingActivity,
        result: completingResult,
        status: ActivityStatus.COMPLETED,
        completedAt: new Date().toISOString()
      };
      
      // Update notes
      // Update notes
      if (completingNotes) {
        completePayload.notes = completingActivity.notes 
          ? completingActivity.notes + '\n\n---\n' + completingNotes 
          : completingNotes;
      }

      await activitiesService.update(completingActivity.id, completePayload);

      // 2. Crear la siguiente actividad si está marcada
      if (scheduleNext) {
        const nextDateObj = new Date(`${nextActivityDate}T${nextActivityTime}`);
        const nextPayload: any = {
          subject: nextActivitySubject.trim() || `Seguimiento: ${completingActivity.subject}`,
          activityType: nextActivityType,
          status: ActivityStatus.PLANNED,
          accountId: completingActivity.accountId,
          userId: nextActivityUserId || (user?.id as string),
          parentActivityId: completingActivity.id,
          plannedDate: nextDateObj.toISOString(),
        };

        if (completingActivity.dealId) nextPayload.dealId = completingActivity.dealId;
        if (completingActivity.contactId) nextPayload.contactId = completingActivity.contactId;
        await activitiesService.create(nextPayload);
        showNotification('Actividad completada y seguimiento programado');
      } else {
        showNotification('Actividad completada');
      }

      setCompletingActivity(null);
      fetchData();
    } catch (error: any) {
      console.error(error);
      showNotification(error.response?.data?.error || 'Error al completar la actividad', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const TabButton = ({ id, icon, label }: { id: Tab, icon: React.ReactNode, label: string }) => {
    const isActive = activeTab === id;
    return (
      <button
        onClick={() => {
          setActiveTab(id);
          setIsBulkSelectionMode(false);
          setIsBulkSelectionModeContacts(false);
          setIsBulkSelectionModeActivities(false);
          setSelectedAccounts(new Set());
          setSelectedContacts(new Set());
          setSelectedActivities(new Set());
        }}
        className={`flex items-center gap-2 pb-3 border-b-2 text-sm font-semibold transition-colors whitespace-nowrap px-1 ${
          isActive 
            ? 'border-[#001c3a] text-[#001c3a]' 
            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
        }`}
      >
        {icon} {label}
      </button>
    );
  };

  const totalAccountsPages = Math.max(1, Math.ceil(filteredAccounts.length / ITEMS_PER_PAGE));
  const safeAccountsPage = Math.min(accountsPage, totalAccountsPages);
  const totalContactsPages = Math.max(1, Math.ceil(filteredContacts.length / ITEMS_PER_PAGE));
  const safeContactsPage = Math.min(contactsPage, totalContactsPages);

  const paginatedAccounts = filteredAccounts.slice((safeAccountsPage - 1) * ITEMS_PER_PAGE, safeAccountsPage * ITEMS_PER_PAGE);
  const paginatedContacts = filteredContacts.slice((safeContactsPage - 1) * ITEMS_PER_PAGE, safeContactsPage * ITEMS_PER_PAGE);

  return (
      <div className="p-4 md:p-8 w-full max-w-7xl mx-auto min-h-full relative font-sans">
      {/* Import Success Overlay */}
      <AnimatePresence>
        {showSuccessOverlay && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center"
            >
              <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle size={40} />
              </div>
              <h3 className="text-2xl font-bold text-slate-800 mb-2">¡Importación Exitosa!</h3>
                              <div className="text-slate-600 mb-8 text-sm">
                  <p className="text-base mb-3">
                    Se importaron <span className="font-bold text-slate-800 text-lg">{importCount}</span> registros nuevos a la base de datos de {activeTab === 'accounts' ? 'Empresas' : 'Contactos'} exitosamente.
                  </p>
                  {duplicateCount > 0 && (
                      <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-700 flex flex-col gap-1 items-center">
                        <span className="font-bold">Aviso de duplicados</span>
                        <span>Se omitieron <strong>{duplicateCount}</strong> registros porque ya existían en el sistema o les faltaba un dato obligatorio.</span>
                      </div>
                    )}
                    {importErrors.length > 0 && (
                      <div className="mt-4 p-3 bg-sky-50 border border-sky-200 rounded-lg text-sky-700 flex flex-col gap-2 items-start text-left">
                        <span className="font-bold w-full text-center">Avisos de Importación</span>
                        <ul className="list-disc pl-4 w-full">
                          {importErrors.map((err, i) => <li key={i}>{err}</li>)}
                        </ul>
                      </div>
                    )}
                </div>
              <button 
                onClick={() => setShowSuccessOverlay(false)}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl transition-colors"
              >
                Continuar
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Header & Controls */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-6 mb-8"
      >
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-black text-[#001c3a] uppercase tracking-tight">
              CRM
            </h1>
            <p className="text-slate-500 mt-1 text-sm">
              Gestión comercial de clientes y oportunidades.
            </p>
          </div>
          
          <div className="flex flex-wrap items-center justify-end gap-3 w-full md:w-auto">
            {activeTab !== 'dashboard' && activeTab !== 'accounts' && activeTab !== 'contacts' && (
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all border ${showFilters ? 'bg-[#001c3a] text-white border-[#001c3a]' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 shadow-sm'}`}
              >
                <LayoutGrid size={16} /> Filtros
              </button>
            )}
            <div className="relative w-full md:w-80 shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Buscar por nombre, teléfono, email, CIF..."
                className="w-full pl-9 pr-9 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#001c3a] transition-all shadow-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors"
                  title="Limpiar búsqueda"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap gap-4 shadow-sm">
                

                {activeTab === 'deals' && (
                  <>
                    <div className="space-y-1.5 w-full md:w-48">
                      <label className="text-xs font-bold text-slate-500 uppercase">Nombre</label>
                      <input type="text" value={dealsFilters.name} onChange={(e) => setDealsFilters({...dealsFilters, name: e.target.value})} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm" />
                    </div>
                    <div className="space-y-1.5 w-full md:w-48">
                      <label className="text-xs font-bold text-slate-500 uppercase">Responsable</label>
                      <select value={dealsFilters.userId} onChange={(e) => setDealsFilters({...dealsFilters, userId: e.target.value})} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm">
                        <option value="">Cualquier responsable</option>
                        {crmUsers.map(u => <option key={u.id} value={u.id}>{(u as any).display_name || u.name}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5 w-full md:w-48">
                      <label className="text-xs font-bold text-slate-500 uppercase">Estado</label>
                      <select value={dealsFilters.stage} onChange={(e) => setDealsFilters({...dealsFilters, stage: e.target.value})} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm">
                        <option value="">Cualquiera</option>
                        {DEAL_STAGES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5 w-full md:w-48">
                      <label className="text-xs font-bold text-slate-500 uppercase">Monto Mínimo</label>
                      <input type="number" value={dealsFilters.amountMin} onChange={(e) => setDealsFilters({...dealsFilters, amountMin: e.target.value})} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm" />
                    </div>
                    <div className="space-y-1.5 w-full md:w-48">
                      <label className="text-xs font-bold text-slate-500 uppercase">Monto Máximo</label>
                      <input type="number" value={dealsFilters.amountMax} onChange={(e) => setDealsFilters({...dealsFilters, amountMax: e.target.value})} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm" />
                    </div>
                    <div className="space-y-1.5 w-full md:w-64">
                      <label className="text-xs font-bold text-slate-500 uppercase">Creación (Desde - Hasta)</label>
                      <div className="flex items-center gap-2">
                        <input type="date" value={dealsFilters.startDate} onChange={(e) => setDealsFilters({...dealsFilters, startDate: e.target.value})} className="w-full px-2 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm" />
                        <span className="text-slate-400">-</span>
                        <input type="date" value={dealsFilters.endDate} onChange={(e) => setDealsFilters({...dealsFilters, endDate: e.target.value})} className="w-full px-2 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm" />
                      </div>
                    </div>
                    <div className="space-y-1.5 w-full md:w-64">
                      <label className="text-xs font-bold text-slate-500 uppercase">Cierre Estimado (Desde - Hasta)</label>
                      <div className="flex items-center gap-2">
                        <input type="date" value={dealsFilters.closeDateFrom} onChange={(e) => setDealsFilters({...dealsFilters, closeDateFrom: e.target.value})} className="w-full px-2 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm" />
                        <span className="text-slate-400">-</span>
                        <input type="date" value={dealsFilters.closeDateTo} onChange={(e) => setDealsFilters({...dealsFilters, closeDateTo: e.target.value})} className="w-full px-2 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm" />
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'quotations' && (
                  <>
                    <div className="space-y-1.5 w-full md:w-48">
                      <label className="text-xs font-bold text-slate-500 uppercase">Estado</label>
                      <select value={quotationsFilters.status} onChange={(e) => setQuotationsFilters({...quotationsFilters, status: e.target.value})} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm">
                        <option value="">Todos los estados</option>
                        <option value="DRAFT">Borrador</option>
                        <option value="SENT">Enviada</option>
                        <option value="PENDING_SIGNATURE">Pendiente Firma</option>
                        <option value="SIGNED">Firmado</option>
                        <option value="ACCEPTED">Aceptada</option>
                        <option value="REJECTED">Rechazada</option>
                        <option value="EXPIRED">Caducada</option>
                      </select>
                    </div>
                    <div className="space-y-1.5 w-full md:w-48">
                      <label className="text-xs font-bold text-slate-500 uppercase">Línea</label>
                      <select value={quotationsFilters.businessLineId} onChange={(e) => setQuotationsFilters({...quotationsFilters, businessLineId: e.target.value})} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm">
                        <option value="">Todas las líneas</option>
                        {businessLines.map(bl => (
                          <option key={bl.id} value={bl.id}>{bl.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5 w-full md:w-64">
                      <label className="text-xs font-bold text-slate-500 uppercase">Fecha (Desde - Hasta)</label>
                      <div className="flex items-center gap-2">
                        <input type="date" value={quotationsFilters.startDate} onChange={(e) => setQuotationsFilters({...quotationsFilters, startDate: e.target.value})} className="w-full px-2 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm" />
                        <span className="text-slate-400">-</span>
                        <input type="date" value={quotationsFilters.endDate} onChange={(e) => setQuotationsFilters({...quotationsFilters, endDate: e.target.value})} className="w-full px-2 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#001c3a] shadow-sm" />
                      </div>
                    </div>
                  </>
                )}

                
                
                
                <div className="w-full flex justify-end">
                  <button 
                    onClick={() => {
                      setAccountsFilters({ name: '', cif: '', sector: '', sectors: [], activityStatus: 'ALL', city: '', email: '', phone: '', startDate: '', endDate: '', orderBy: 'createdAt', orderDir: 'desc' });
                      setContactsFilters({ name: '', email: '', phone: '', position: '', accountId: '', sector: '', sectors: [], activityStatus: 'ALL', commercialStatus: 'ALL', startDate: '', endDate: '', orderBy: 'createdAt', orderDir: 'desc' });
                      setDealsFilters({ name: '', amountMin: '', amountMax: '', stage: '', userId: '', accountId: '', contactId: '', startDate: '', endDate: '', closeDateFrom: '', closeDateTo: '' });
                      setQuotationsFilters({ status: '', businessLineId: '', startDate: '', endDate: '' });
                      setActivitiesFilters({ subject: '', notes: '', activityType: '', result: '', userId: '', dealId: '', accountId: '', contactId: '', parentActivityId: '', startDate: '', endDate: '', completedAtFrom: '', completedAtTo: '', plannedDateFrom: '', plannedDateTo: '' });
                    }}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors"
                  >
                    Limpiar filtros
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TABS (Como en el mockup) */}
        <div className="flex overflow-x-auto border-b border-slate-200 hide-scrollbar gap-8">
          <TabButton id="dashboard" icon={<LayoutGrid size={16}/>} label="Panel" />
          <TabButton id="accounts" icon={<Building2 size={16}/>} label="Empresas" />
          <TabButton id="contacts" icon={<Users size={16}/>} label="Contactos" />
          <TabButton id="deals" icon={<TrendingUp size={16}/>} label="Negocios" />
          <TabButton id="quotations" icon={<FileText size={16}/>} label="Cotizaciones" />
          <TabButton id="reports" icon={<BarChart2 size={16}/>} label="Informes CRM" />
          <TabButton id="library" icon={<Book size={16}/>} label="Biblioteca" />
        </div>
      </motion.div>

      {/* Alertas */}
      <div className="fixed top-20 right-4 md:right-8 z-50 flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 50 }}
              className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl flex items-center gap-3 shadow-xl max-w-sm pointer-events-auto"
            >
              <AlertCircle size={20} className="shrink-0" />
              <span className="font-medium text-sm">{error}</span>
            </motion.div>
          )}
          {success && (
            <motion.div 
              initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 50 }}
              className="bg-emerald-50 border border-emerald-200 text-emerald-700 p-4 rounded-xl flex items-center gap-3 shadow-xl max-w-sm pointer-events-auto"
            >
              <CheckCircle size={20} className="shrink-0" />
              <span className="font-medium text-sm">{success}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* TABS CONTENT */}
      {activeTab === 'dashboard' && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl shadow-sm border border-slate-200/60 overflow-hidden relative z-10"
        >
          {/* Dashboard Header */}
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Calendar className="text-[#001c3a]" size={20} />
              <h2 className="text-lg font-bold text-slate-800">
                {dashboardActivityStatusFilter === 'PLANNED' 
                  ? 'Mis actividades pendientes' 
                  : dashboardActivityStatusFilter === 'COMPLETED' 
                  ? 'Actividades completadas' 
                  : 'Todas las actividades'}
              </h2>
              <span className="bg-slate-200 text-slate-700 text-xs font-bold px-2.5 py-0.5 rounded-full">{filteredActivities.length}</span>
              {dashboardActivityStatusFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setDashboardActivityStatusFilter('ALL')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-200 transition-all cursor-pointer ml-1"
                  title="Mostrar todas las actividades registradas"
                >
                  Ver todas ({activities.length})
                </button>
              )}
              {dashboardActivityUserFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setDashboardActivityUserFilter('ALL')}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-lg border border-slate-200 transition-all cursor-pointer"
                  title="Ver actividades de todo el equipo"
                >
                  Ver todo el equipo
                </button>
              )}
            </div>
            
            <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
              <button 
                onClick={fetchData} 
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all bg-white border border-slate-200 text-slate-600 hover:text-[#001c3a] hover:bg-slate-50 shadow-sm active:scale-95"
                title="Actualizar datos"
              >
                <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
              </button>

              <button
                onClick={() => handleExportDashboardActivities('excel')}
                disabled={exportingTarget !== null}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 hover:text-emerald-800 shadow-sm active:scale-95 disabled:opacity-50"
                title="Exportar a Excel"
              >
                {exportingTarget === 'excel' ? <RefreshCw size={16} className="animate-spin" /> : <FileText size={16} />}
              </button>

              <button
                type="button"
                onClick={toggleBulkSelectionModeActivities}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm active:scale-95 cursor-pointer ${
                  isBulkSelectionModeActivities 
                    ? 'bg-blue-100 text-blue-700 border border-blue-300 hover:bg-blue-200' 
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
                title="Activar o desactivar modo de selección múltiple"
              >
                <CheckSquare size={16} />
                <span className="hidden sm:inline">{isBulkSelectionModeActivities ? 'Cancelar Selección' : 'Selección Múltiple'}</span>
              </button>
              
              <button
                onClick={() => {
                  if (accounts.length === 0) {
                    showNotification('Debes crear al menos una empresa antes', 'error');
                    return;
                  }
                  setEditingActivity({ 
                    subject: '', 
                    activityType: ActivityType.CALL,
                    accountId: accounts[0].id,
                    userId: user?.id || ''
                  });
                  setShowActivityModal(true);
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-[#001c3a] text-white hover:bg-slate-800 shadow-md active:scale-95"
              >
                <Plus size={16} /> Nueva actividad
              </button>
            </div>
          </div>

                      {/* Filters Bar */}
            <div className="p-3 border-b border-slate-100 bg-slate-50 flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3 w-full">
                  <SearchableAccountFilter
                    value={dashboardActivityAccountFilter}
                    onChange={(id) => {
                      setDashboardActivityAccountFilter(id);
                      if (id === 'ALL' || (dashboardActivityContactFilter !== 'ALL' && contacts.find(c => c.id === dashboardActivityContactFilter)?.accountId !== id)) {
                        setDashboardActivityContactFilter('ALL');
                      }
                    }}
                    accounts={accounts}
                    activitiesCount={accountActivitiesCount}
                  />

                  <SearchableContactFilter
                    value={dashboardActivityContactFilter}
                    onChange={(id) => setDashboardActivityContactFilter(id)}
                    contacts={contacts.filter(c => dashboardActivityAccountFilter === 'ALL' || c.accountId === dashboardActivityAccountFilter)}
                  />
  
                  <select 
                    value={dashboardActivityStatusFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDashboardActivityStatusFilter(val);
                      if (val === 'PLANNED' && (activitiesFilters.result || activitiesFilters.completedAtFrom || activitiesFilters.completedAtTo)) {
                        setActivitiesFilters(prev => ({ ...prev, result: '', completedAtFrom: '', completedAtTo: '' }));
                      }
                    }}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#001c3a]/20 cursor-pointer shadow-sm"
                  >
                    <option value="ALL">Todas las actividades</option>
                    <option value="PLANNED">Planeadas</option>
                    <option value="COMPLETED">Completadas</option>
                  </select>
  
                  <select 
                    value={dashboardActivityUserFilter}
                    onChange={(e) => setDashboardActivityUserFilter(e.target.value)}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#001c3a]/20 cursor-pointer shadow-sm"
                  >
                    <option value="ALL">Cualquier responsable</option>
                    {crmUsers.map((u, idx) => (
                      <option key={u.id || `crmu-${idx}`} value={u.id}>{(u as any).display_name || u.name}</option>
                    ))}
                  </select>

                  <select 
                    value={dashboardActivitySort}
                    onChange={(e) => setDashboardActivitySort(e.target.value)}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#001c3a]/20 cursor-pointer shadow-sm"
                  >
                    <option value="PLANNED_ASC">Orden: Más próximos</option>
                    <option value="PLANNED_DESC">Orden: Más lejanos</option>
                    <option value="CREATED_DESC">Orden: Más recientes</option>
                    <option value="CREATED_ASC">Orden: Más antiguos</option>
                  </select>
  
                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      onClick={() => {
                        setDashboardActivityStatusFilter('PLANNED');
                        setDashboardActivityUserFilter((currentUserRole === 'SUPERADMIN' || currentUserRole === 'ADMIN') ? 'ALL' : (user?.id || 'ALL'));
                        setDashboardActivityDateFilter('ALL');
                        setDashboardActivitySort('PLANNED_ASC');
                        setDashboardActivityRangeFrom('');
                        setDashboardActivityRangeTo('');
                        setDashboardActivityAccountFilter('ALL');
                        setDashboardActivityContactFilter('ALL');
                        setDashboardActivityBusinessLineFilter('ALL');
                        setActivitiesFilters({ subject: '', notes: '', activityType: '', result: '', userId: '', dealId: '', accountId: '', contactId: '', parentActivityId: '', startDate: '', endDate: '', completedAtFrom: '', completedAtTo: '', plannedDateFrom: '', plannedDateTo: '' });
                      }}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all border bg-white text-slate-600 border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 shadow-sm"
                      title="Restablecer filtros"
                    >
                      Resetear
                    </button>
                    <button 
                      onClick={() => setShowMoreDashboardFilters(!showMoreDashboardFilters)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all border ${showMoreDashboardFilters ? 'bg-slate-200 text-slate-700 border-slate-300' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'} shadow-sm`}
                    >
                      <Filter size={14} /> Más filtros
                    </button>
                  </div>
              </div>
  
              {showMoreDashboardFilters && (
                <div className="flex flex-wrap items-center gap-3 p-3 bg-slate-100/50 rounded-xl border border-slate-200 w-full">
                      <select 
                        value={dashboardActivityBusinessLineFilter}
                        onChange={(e) => setDashboardActivityBusinessLineFilter(e.target.value)}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#001c3a]/20 cursor-pointer shadow-sm flex-1 min-w-[150px]"
                      >
                        <option value="ALL">Todas las líneas</option>
                        {businessLines.map((b, idx) => (
                          <option key={b.id || `bl-${idx}`} value={b.id}>{b.name}</option>
                        ))}
                      </select>
  
                      <select 
                        value={dashboardActivityDateFilter}
                        onChange={(e) => setDashboardActivityDateFilter(e.target.value)}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#001c3a]/20 cursor-pointer shadow-sm flex-1 min-w-[150px]"
                      >
                        <option value="ALL">Cualquier fecha</option>
                        <option value="TODAY">Hoy</option>
                        <option value="TOMORROW">Mañana</option>
                        <option value="WEEK">Esta semana</option>
                        <option value="OVERDUE">Atrasadas</option>
                        <option value="RANGE">Intervalo personalizado...</option>
                      </select>
  
                      {dashboardActivityDateFilter === 'RANGE' && (
                        <div className="flex items-center gap-2">
                          <input type="date" value={dashboardActivityRangeFrom} onChange={e => setDashboardActivityRangeFrom(e.target.value)} className="px-2 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#001c3a]" />
                          <span className="text-slate-400 text-xs">hasta</span>
                          <input type="date" value={dashboardActivityRangeTo} onChange={e => setDashboardActivityRangeTo(e.target.value)} className="px-2 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-[#001c3a]" />
                        </div>
                      )}
  

  
                      <select value={activitiesFilters.activityType} onChange={(e) => setActivitiesFilters({...activitiesFilters, activityType: e.target.value})} className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#001c3a]/20 cursor-pointer shadow-sm flex-1 min-w-[150px]">
                        <option value="">Tipo: Todos</option>
                        <option value={ActivityType.CALL}>Llamada</option>
                        <option value={ActivityType.REUNION_COMERCIAL}>Reunión Comercial</option>
                        <option value={ActivityType.REUNION_SEGUIMIENTO}>Reunión Seguimiento</option>
                        <option value={ActivityType.COTIZACION}>Cotización</option>
                        <option value={ActivityType.SEGUIMIENTO}>Seguimiento</option>
                        <option value={ActivityType.EMAIL}>Email</option>
                        <option value={ActivityType.TASK}>Tarea Genérica</option>
                      </select>
  
                      <select
                        value={activitiesFilters.result}
                        onChange={(e) => {
                          const newResult = e.target.value;
                          setActivitiesFilters({ ...activitiesFilters, result: newResult });
                          // Las actividades con resultado ya fueron completadas; cambiamos automáticamente de 'Planeadas' a 'ALL' para que se muestren todas
                          if (newResult && dashboardActivityStatusFilter === 'PLANNED') {
                            setDashboardActivityStatusFilter('ALL');
                          }
                        }}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#001c3a]/20 cursor-pointer shadow-sm flex-1 min-w-[150px]"
                      >
                        <option value="">Resultado: Todos</option>
                        {ACTIVITY_RESULT_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
  
                      <div className="flex items-center bg-white border border-slate-200 rounded-xl h-10 px-3 shadow-sm gap-2">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Creado:</span>
                        <input type="date" value={activitiesFilters.startDate} onChange={(e) => setActivitiesFilters({...activitiesFilters, startDate: e.target.value})} className="w-28 text-sm bg-transparent focus:outline-none text-slate-700 font-medium" />
                        <span className="text-slate-300">-</span>
                        <input type="date" value={activitiesFilters.endDate} onChange={(e) => setActivitiesFilters({...activitiesFilters, endDate: e.target.value})} className="w-28 text-sm bg-transparent focus:outline-none text-slate-700 font-medium" />
                      </div>
  
                      <div className="flex items-center bg-white border border-slate-200 rounded-xl h-10 px-3 shadow-sm gap-2">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Comp.:</span>
                        <input
                          type="date"
                          value={activitiesFilters.completedAtFrom}
                          onChange={(e) => {
                            const val = e.target.value;
                            setActivitiesFilters({ ...activitiesFilters, completedAtFrom: val });
                            if (val && dashboardActivityStatusFilter === 'PLANNED') {
                              setDashboardActivityStatusFilter('ALL');
                            }
                          }}
                          className="w-28 text-sm bg-transparent focus:outline-none text-slate-700 font-medium"
                        />
                        <span className="text-slate-300">-</span>
                        <input
                          type="date"
                          value={activitiesFilters.completedAtTo}
                          onChange={(e) => {
                            const val = e.target.value;
                            setActivitiesFilters({ ...activitiesFilters, completedAtTo: val });
                            if (val && dashboardActivityStatusFilter === 'PLANNED') {
                              setDashboardActivityStatusFilter('ALL');
                            }
                          }}
                          className="w-28 text-sm bg-transparent focus:outline-none text-slate-700 font-medium"
                        />
                      </div>
                </div>
              )}
            </div>

            {/* Activities List */}
          {isLoading && activities.length === 0 ? (
            <div className="p-16 flex flex-col items-center justify-center text-slate-400">
              <RefreshCw size={32} className="animate-spin mb-4 text-[#001c3a]/50" />
              <p className="font-medium text-sm">Cargando actividades...</p>
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar">
              {isBulkSelectionModeActivities && (
                <div className="px-4 py-2.5 bg-blue-50/80 border-b border-blue-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-blue-900 font-medium">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-600 text-white font-bold">
                      {selectedActivities.size} / {filteredActivities.length}
                    </span>
                    <span>seleccionadas</span>
                    <span className="hidden md:inline-block text-blue-700/80 ml-2">
                      💡 <strong>Shift + Clic</strong> entre dos filas para seleccionar todo el rango de golpe
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-500 uppercase mr-1">Selección rápida:</span>
                    {[10, 25, 50, 100].map(qty => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => addBatchToSelection(filteredActivities, selectedActivities, setSelectedActivities, setLastSelectedActivityId, qty, 0)}
                        disabled={selectedActivities.size >= filteredActivities.length}
                        className="px-2.5 py-1 rounded-md bg-white border border-blue-200 text-blue-700 font-bold hover:bg-blue-100 disabled:opacity-40 transition-colors shadow-2xs cursor-pointer"
                        title={`Sumar ${qty} actividades más a la selección`}
                      >
                        +{qty}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={toggleAllFilteredActivities}
                      className="px-2.5 py-1 rounded-md bg-blue-600 text-white font-bold hover:bg-blue-700 transition-colors shadow-2xs cursor-pointer"
                    >
                      {selectedActivities.size === filteredActivities.length && filteredActivities.length > 0
                        ? 'Deseleccionar todas'
                        : `Todas (${filteredActivities.length})`}
                    </button>
                    {selectedActivities.size > 0 && (
                      <button
                        type="button"
                        onClick={() => { setSelectedActivities(new Set()); setLastSelectedActivityId(null); }}
                        className="px-2.5 py-1 rounded-md bg-white border border-slate-300 text-slate-600 font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                </div>
              )}
              <table className={`w-full text-left border-collapse table-fixed min-w-[1150px] ${isBulkSelectionModeActivities ? 'select-none' : ''}`}>
                <thead>
                  <tr className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider font-bold">
                    {isBulkSelectionModeActivities && (
                      <th className="p-3.5 border-b border-slate-200 text-center w-12">
                        <input
                          type="checkbox"
                          checked={filteredActivities.length > 0 && selectedActivities.size === filteredActivities.length}
                          onChange={toggleAllFilteredActivities}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          title={selectedActivities.size === filteredActivities.length ? "Deseleccionar todas" : "Seleccionar todas"}
                        />
                      </th>
                    )}
                    <th className="p-3.5 border-b border-slate-200 text-center w-14">St</th>
                    <th className="p-3.5 border-b border-slate-200 w-52">Actividad</th>
                    <th className="p-3.5 border-b border-slate-200 w-80">Contacto</th>
                    <th className="p-3.5 border-b border-slate-200 w-72">Contexto</th>
                    <th className="p-3.5 border-b border-slate-200 w-auto">Asunto y Resp.</th>
                    <th className="p-3.5 border-b border-slate-200 text-right sticky right-0 bg-slate-50 z-20 shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.05)] w-28"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {filteredActivities.length > 0 ? (
                      filteredActivities.map((act, actIdx) => {
                        const isExpanded = expandedDashboardActivityId === act.id;
                        const timeStatus = getActivityTimeStatus(act);
                        const theme = getActivityColorTheme(timeStatus, isExpanded);
                        return (
                          <React.Fragment key={act.id || `act-${actIdx}`}>
                            <tr 
                              className={`cursor-pointer transition-colors group ${
                                isBulkSelectionModeActivities && selectedActivities.has(act.id)
                                  ? 'bg-blue-50/90 border-blue-300 ring-1 ring-blue-400/30'
                                  : isExpanded ? theme.expandedRow : theme.unselectedRow
                              }`}
                              onClick={(e) => {
                                if (isBulkSelectionModeActivities) {
                                  toggleActivitySelection(act.id, e.shiftKey);
                                } else {
                                  setExpandedDashboardActivityId(isExpanded ? null : act.id);
                                }
                              }}
                              onDoubleClick={(e) => { e.stopPropagation(); !isBulkSelectionModeActivities && setRecord360({ id: act.id, type: 'activity', accountId: act.accountId }); }}
                            >
                              {isBulkSelectionModeActivities && (
                                <td
                                  className="p-3.5 text-center align-middle"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleActivitySelection(act.id, e.shiftKey);
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedActivities.has(act.id)}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleActivitySelection(act.id, e.shiftKey);
                                    }}
                                    onChange={() => {}}
                                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                  />
                                </td>
                              )}
                              <td className={`p-3.5 text-center align-middle transition-colors ${theme.firstCell}`} onClick={e => e.stopPropagation()}>
                                <button
                                  onClick={(e) => { 
                                    e.stopPropagation();
                                    if (act.completedAt) return;
                                    setCompletingActivity(act);
                                    setCompletingResult(null);
                                    setCompletingNotes('');
                                    setScheduleNext(true);
                                    setNextActivityType(ActivityType.CALL);
                                    setNextActivityDate(new Date(Date.now() + 86400000).toISOString().split('T')[0]);
                                    setNextActivityTime('10:00');
                                    setNextActivityUserId(user?.id || '');
                                    setNextActivitySubject(`Seguimiento: ${act.subject}`);
                                  }}
                                  title={act.completedAt ? "Actividad completada" : "Completar Actividad"}
                                  className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-emerald-600 inline-flex transition-colors"
                                >
                                  <CheckCircle size={20} className={act.completedAt ? "text-emerald-500" : ""} />
                                </button>
                              </td>
                              <td className={`p-3.5 align-middle whitespace-nowrap transition-colors ${theme.midCell}`}>
                                <div className="flex items-center gap-3">
                                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs border ${theme.iconBox}`}>
                                    {getActivityIcon(act.activityType, 20)}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm font-bold text-slate-900 tracking-tight">{getActivityTypeLabel(act.activityType)}</span>
                                      {timeStatus === 'overdue' && (
                                        <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-300 shadow-2xs">
                                          Vencida
                                        </span>
                                      )}
                                      {timeStatus === 'today' && (
                                        <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 border border-blue-300 shadow-2xs">
                                          Hoy
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex flex-col gap-1 mt-1">
                                      <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5" title="Fecha de Creación">
                                        <Clock size={12} className="text-slate-400 shrink-0" />
                                        <span>Creada: <span className="font-semibold text-slate-700">{new Date(act.createdAt).toLocaleDateString()}</span></span>
                                      </div>
                                      {(act.status === 'COMPLETED' || act.completedAt) ? (
                                        <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md flex items-center gap-1.5 w-fit" title="Fecha Completada">
                                          <Calendar size={12} className="text-emerald-500 shrink-0" />
                                          <span>Completada: {new Date(act.completedAt || act.plannedDate || act.createdAt).toLocaleDateString()}</span>
                                        </div>
                                      ) : act.plannedDate && (
                                        <div className={theme.dateBadge} title={`Fecha ${theme.datePrefix}`}>
                                          <Calendar size={12} className={`${theme.dateIcon} shrink-0`} />
                                          <span>{theme.datePrefix}: {parsePlannedDate(act.plannedDate).toLocaleDateString()}</span>
                                        </div>
                                      )}
                                      {act.result && (
                                        <div
                                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md border w-fit flex items-center gap-1 ${
                                            act.result === ActivityResult.UNSUCCESSFUL || act.result === ActivityResult.NO_TARGET
                                              ? 'bg-red-50 text-red-700 border-red-200'
                                              : act.result === ActivityResult.INTERESTED || act.result === ActivityResult.SUCCESSFUL
                                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                              : 'bg-amber-50 text-amber-800 border-amber-200'
                                          }`}
                                          title="Resultado de la actividad"
                                        >
                                          <span>Resultado: {getActivityResultLabel(act.result)}</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className={`p-3.5 align-middle overflow-hidden transition-colors ${theme.midCell}`}>
                                {act.contact?.name ? (
                                  (() => {
                                    const targetContactId = act.contactId || (act.contact as any)?.id || '';
                                    const isEditingPhone =
                                      inlineContactEdit?.contactId === targetContactId &&
                                      inlineContactEdit?.field === 'phone';
                                    const isEditingEmail =
                                      inlineContactEdit?.contactId === targetContactId &&
                                      inlineContactEdit?.field === 'email';

                                    return (
                                      <div className="flex flex-col gap-1.5 max-w-full">
                                        <div
                                          className="flex items-center gap-1.5 text-[15px] font-bold text-slate-900 flex-wrap group/cname"
                                          onDoubleClick={(e) => {
                                            e.stopPropagation();
                                            handleOpenEditContactFromActivity(act);
                                          }}
                                          title="Doble clic para abrir y editar la ficha del contacto"
                                        >
                                          <Users size={17} className="text-[#001c3a] shrink-0" />
                                          <span className="truncate hover:text-blue-700 transition-colors">
                                            {act.contact.name}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleOpenEditContactFromActivity(act);
                                            }}
                                            className="p-1 rounded-md text-slate-400 hover:text-blue-700 hover:bg-blue-50 opacity-70 group-hover/cname:opacity-100 transition-all cursor-pointer"
                                            title="Editar ficha completa del contacto (nombre, cargo, teléfono, email, notas)"
                                          >
                                            <Edit2 size={13} />
                                          </button>
                                          {(() => {
                                            const fullContact = contacts.find(c => c.id === act.contactId) || (act.contact as any);
                                            if (!fullContact?.id && !act.contactId) return null;
                                            const st = getContactCommercialStatus({ id: act.contactId || fullContact.id, notes: fullContact?.notes }, deals, activities);
                                            if (st.status === 'CLIENT') {
                                              return (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs" title={st.label}>
                                                  <Star size={10} className="fill-emerald-600 text-emerald-600" /> Ya es Cliente
                                                </span>
                                              );
                                            }
                                            if (st.status === 'DO_NOT_CALL') {
                                              return (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-red-100 text-red-800 border border-red-300 shadow-2xs" title={st.label}>
                                                  <Ban size={10} className="text-red-600" /> No llamar
                                                </span>
                                              );
                                            }
                                            return null;
                                          })()}
                                        </div>
                                        {act.contact.position && (
                                          <div className="text-xs text-slate-500 font-medium truncate ml-6 -mt-0.5">
                                            {act.contact.position}
                                          </div>
                                        )}
                                        <div className="flex flex-col gap-1.5 mt-1 ml-6" onClick={(e) => e.stopPropagation()}>
                                          {/* Teléfono con edición directa (doble clic o lápiz) */}
                                          {isEditingPhone ? (
                                            <div className="flex items-center gap-1 bg-white border-2 border-emerald-500 rounded-lg px-2 py-1 shadow-sm w-full max-w-[240px]">
                                              <Phone size={14} className="text-emerald-600 shrink-0" />
                                              <input
                                                autoFocus
                                                type="tel"
                                                value={inlineContactEdit.value}
                                                onChange={(e) =>
                                                  setInlineContactEdit({ ...inlineContactEdit, value: e.target.value })
                                                }
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleSaveInlineContactField();
                                                  } else if (e.key === 'Escape') {
                                                    setInlineContactEdit(null);
                                                  }
                                                }}
                                                placeholder="Teléfono..."
                                                className="w-full text-xs font-bold text-slate-800 bg-transparent outline-none"
                                              />
                                              <button
                                                type="button"
                                                disabled={isSavingInlineContact}
                                                onClick={handleSaveInlineContactField}
                                                className="p-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                                                title="Guardar teléfono (Enter)"
                                              >
                                                <Check size={12} />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setInlineContactEdit(null)}
                                                className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                                                title="Cancelar (Esc)"
                                              >
                                                <X size={12} />
                                              </button>
                                            </div>
                                          ) : act.contact.phone ? (
                                            <div
                                              className="inline-flex items-center gap-1 w-fit max-w-full group/phone-wrap"
                                              onDoubleClick={(e) => {
                                                e.stopPropagation();
                                                if (targetContactId) {
                                                  setInlineContactEdit({
                                                    contactId: targetContactId,
                                                    field: 'phone',
                                                    value: act.contact?.phone || '',
                                                  });
                                                }
                                              }}
                                              title="Clic para llamar • Doble clic o lápiz para corregir teléfono"
                                            >
                                              <a
                                                href={`tel:${act.contact.phone}`}
                                                onClick={(e) => e.stopPropagation()}
                                                className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:text-emerald-950 border border-emerald-300 px-3 py-1.5 rounded-lg text-[15px] font-extrabold tracking-wide transition-all shadow-xs max-w-full group/phone"
                                              >
                                                <Phone size={16} className="text-emerald-600 group-hover/phone:scale-110 transition-transform shrink-0" />
                                                <span className="truncate">{act.contact.phone}</span>
                                              </a>
                                              {targetContactId && (
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setInlineContactEdit({
                                                      contactId: targetContactId,
                                                      field: 'phone',
                                                      value: act.contact?.phone || '',
                                                    });
                                                  }}
                                                  className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 opacity-70 group-hover/phone-wrap:opacity-100 transition-all cursor-pointer shrink-0"
                                                  title="Editar teléfono aquí mismo"
                                                >
                                                  <Edit2 size={13} />
                                                </button>
                                              )}
                                            </div>
                                          ) : targetContactId ? (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setInlineContactEdit({
                                                  contactId: targetContactId,
                                                  field: 'phone',
                                                  value: '',
                                                });
                                              }}
                                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-400 hover:text-emerald-700 bg-slate-50 hover:bg-emerald-50 border border-dashed border-slate-300 hover:border-emerald-300 w-fit transition-all cursor-pointer"
                                            >
                                              <Phone size={12} /> + Añadir teléfono
                                            </button>
                                          ) : null}

                                          {/* Email con edición directa (doble clic o lápiz) */}
                                          {isEditingEmail ? (
                                            <div className="flex items-center gap-1 bg-white border-2 border-sky-500 rounded-lg px-2 py-1 shadow-sm w-full max-w-[260px]">
                                              <Mail size={14} className="text-sky-600 shrink-0" />
                                              <input
                                                autoFocus
                                                type="email"
                                                value={inlineContactEdit.value}
                                                onChange={(e) =>
                                                  setInlineContactEdit({ ...inlineContactEdit, value: e.target.value })
                                                }
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleSaveInlineContactField();
                                                  } else if (e.key === 'Escape') {
                                                    setInlineContactEdit(null);
                                                  }
                                                }}
                                                placeholder="correo@empresa.com"
                                                className="w-full text-xs font-semibold text-slate-800 bg-transparent outline-none"
                                              />
                                              <button
                                                type="button"
                                                disabled={isSavingInlineContact}
                                                onClick={handleSaveInlineContactField}
                                                className="p-1 rounded bg-sky-600 hover:bg-sky-700 text-white transition-colors cursor-pointer"
                                                title="Guardar email (Enter)"
                                              >
                                                <Check size={12} />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setInlineContactEdit(null)}
                                                className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                                                title="Cancelar (Esc)"
                                              >
                                                <X size={12} />
                                              </button>
                                            </div>
                                          ) : act.contact.email ? (
                                            <div
                                              className="inline-flex items-center gap-1 w-fit max-w-full group/email-wrap"
                                              onDoubleClick={(e) => {
                                                e.stopPropagation();
                                                if (targetContactId) {
                                                  setInlineContactEdit({
                                                    contactId: targetContactId,
                                                    field: 'email',
                                                    value: act.contact?.email || '',
                                                  });
                                                }
                                              }}
                                              title="Clic para enviar correo • Doble clic o lápiz para corregir email"
                                            >
                                              <a
                                                href={`mailto:${act.contact.email}`}
                                                onClick={(e) => e.stopPropagation()}
                                                className="inline-flex items-center gap-2 bg-sky-50 text-sky-900 hover:bg-sky-100 hover:text-sky-950 border border-sky-300 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-xs max-w-[220px] group/email"
                                              >
                                                <Mail size={15} className="text-sky-600 group-hover/email:scale-110 transition-transform shrink-0" />
                                                <span className="truncate">{act.contact.email}</span>
                                              </a>
                                              {targetContactId && (
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setInlineContactEdit({
                                                      contactId: targetContactId,
                                                      field: 'email',
                                                      value: act.contact?.email || '',
                                                    });
                                                  }}
                                                  className="p-1.5 rounded-lg text-slate-400 hover:text-sky-700 hover:bg-sky-50 border border-transparent hover:border-sky-200 opacity-70 group-hover/email-wrap:opacity-100 transition-all cursor-pointer shrink-0"
                                                  title="Editar email aquí mismo"
                                                >
                                                  <Edit2 size={13} />
                                                </button>
                                              )}
                                            </div>
                                          ) : targetContactId ? (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setInlineContactEdit({
                                                  contactId: targetContactId,
                                                  field: 'email',
                                                  value: '',
                                                });
                                              }}
                                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-400 hover:text-sky-700 bg-slate-50 hover:bg-sky-50 border border-dashed border-slate-300 hover:border-sky-300 w-fit transition-all cursor-pointer"
                                            >
                                              <Mail size={12} /> + Añadir email
                                            </button>
                                          ) : null}
                                        </div>
                                      </div>
                                    );
                                  })()
                                ) : (
                                  <span className="text-xs text-slate-400 italic font-medium ml-6">Sin contacto</span>
                                )}
                              </td>
                              <td className={`p-3.5 align-middle overflow-hidden transition-colors ${theme.midCell}`}>
                                <div className="flex flex-col gap-1.5 max-w-full">
                                  {act.account?.name ? (
                                    <div className="flex flex-col gap-1">
                                      <div className="flex items-center gap-2 text-sm font-bold text-[#001c3a] truncate">
                                        <Building2 size={16} className="text-slate-500 shrink-0" />
                                        <span className="truncate" title={act.account.name}>{act.account.name}</span>
                                      </div>
                                      {act.accountId && clientAccountIds.has(act.accountId) && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 w-fit ml-6" title="Esta empresa ya es cliente de Coatline">
                                          🏢 Empresa Cliente
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-slate-400 italic font-medium">Sin empresa</span>
                                  )}
                                  {act.dealId && (
                                    <div 
                                      onClick={() => { setActiveTab('deals'); setHighlightedDealId(act.dealId || null); }} 
                                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-amber-100 hover:text-amber-900 rounded-lg px-2.5 py-1 w-fit max-w-full ml-5 border border-slate-200/80 transition-colors cursor-pointer shadow-xs overflow-hidden"
                                      title={`${act.deal?.name || 'Negocio'}${act.deal?.stage ? ` • ${act.deal.stage}` : ''}`}
                                    >
                                      <Briefcase size={13} className="text-slate-500 shrink-0" />
                                      <span className="truncate max-w-[100px]">{act.deal?.name || 'Negocio'}</span>
                                      {act.deal?.stage && <span className="text-slate-400 shrink-0 font-bold text-[10px] uppercase truncate">&bull; {act.deal.stage}</span>}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className={`p-3.5 align-middle overflow-hidden transition-colors ${theme.midCell}`}>
                                <div className="text-sm font-bold text-slate-900 line-clamp-1" title={act.subject}>{act.subject}</div>
                                <div className="flex items-center gap-1.5 mt-1 mb-1 text-xs font-medium text-slate-600">
                                  <User size={13} className="text-slate-400 shrink-0" />
                                  <span className="truncate">{act.user?.name || 'Sin responsable'}</span>
                                </div>
                                {act.notes && <div className="text-xs text-slate-600 line-clamp-2 mt-1 leading-relaxed bg-slate-50/90 p-2 rounded-lg border border-slate-200/60 max-w-full break-words" title={act.notes}>{act.notes}</div>}
                              </td>
                              <td className={`p-3.5 text-right sticky right-0 transition-colors z-10 shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.05)] ${theme.lastCell}`}>
                                <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                  {!act.dealId && (
                                    <button onClick={() => { 
                                      const acc = accounts.find(a => a.id === act.accountId);
                                      setCreatingDealForActivityId(act.id); 
                                      setEditingDeal({ 
                                          name: acc ? `Nuevo Negocio - ${acc.name}` : act.subject, 
                                          accountId: act.accountId, 
                                          contactId: act.contactId || '', 
                                          stage: DealStage.LEAD,
                                          userId: user?.id || ''
                                        }); 
                                      setShowDealModal(true); 
                                    }} className="p-1.5 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors" title="Convertir a Negocio">
                                      <Briefcase size={16} />
                                    </button>
                                  )}
                                  <button onClick={() => { setEditingActivity({ accountId: act.accountId, dealId: act.dealId, parentActivityId: act.id, activityType: ActivityType.SEGUIMIENTO, userId: user?.id || '' }); setShowActivityModal(true); }} className="p-1.5 text-slate-400 hover:text-secondary hover:bg-slate-100 rounded-lg transition-colors" title="Añadir Seguimiento">
                                    <Plus size={16} />
                                  </button>
                                  <button onClick={() => { setEditingActivity(act); setShowActivityModal(true); }} className="p-1.5 text-slate-400 hover:text-secondary hover:bg-slate-100 rounded-lg transition-colors" title="Editar">
                                    <Edit2 size={16} />
                                  </button>
                                  {canDeleteActivity && (
                                    <button onClick={() => setDeletingId({ id: act.id, type: 'activity' })} className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors" title="Eliminar">
                                      <Trash2 size={16} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                            
                            {/* HISTORIAL Y DETALLES EXPANDIDOS */}
                            {isExpanded && (
                              <tr className={theme.drawerRow}>
                                <td colSpan={isBulkSelectionModeActivities ? 7 : 6} className={`p-4 pl-12 ${theme.drawerTd}`}>
                                  <div className="flex items-center justify-between mb-3">
                                    <div className={`flex items-center gap-2 text-xs uppercase tracking-wider font-bold ${theme.drawerTitle}`}>
                                      <History size={14} className={theme.drawerIcon} /> Historial de actividades del registro
                                    </div>
                                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-xs border ${theme.drawerBadge}`}>
                                      Actividad seleccionada
                                    </span>
                                  </div>

                                  {/* Tarjeta de Nota / Comentario de la Actividad Seleccionada */}
                                  <div className={`mb-3.5 bg-white p-3.5 rounded-xl border shadow-xs ${theme.drawerNotesCard}`}>
                                    <div className="flex items-center justify-between mb-2">
                                      <div className={`text-xs font-bold flex items-center gap-1.5 ${theme.drawerTitle}`}>
                                        <FileText size={14} className={theme.drawerIcon} />
                                        <span>Comentario / Nota de la actividad seleccionada:</span>
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        {editingNoteActivityId !== act.id ? (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setEditingNoteActivityId(act.id);
                                              setEditingNoteText(act.notes || '');
                                            }}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-blue-700 bg-slate-50 hover:bg-blue-50 rounded-lg border border-slate-200 hover:border-blue-200 transition-colors shadow-2xs"
                                            title="Editar este comentario directamente aquí"
                                          >
                                            <Edit2 size={12} className="text-slate-500" />
                                            <span>{act.notes ? 'Editar comentario' : '+ Añadir comentario'}</span>
                                          </button>
                                        ) : null}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setEditingActivity(act);
                                            setShowActivityModal(true);
                                          }}
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-purple-700 bg-slate-50 hover:bg-purple-50 rounded-lg border border-slate-200 hover:border-purple-200 transition-colors shadow-2xs"
                                          title="Abrir ficha completa de la actividad"
                                        >
                                          <ExternalLink size={12} className="text-slate-500" />
                                          <span>Abrir actividad</span>
                                        </button>
                                      </div>
                                    </div>

                                    {editingNoteActivityId === act.id ? (
                                      <div className="mt-2 space-y-2">
                                        <textarea
                                          value={editingNoteText}
                                          onChange={(e) => setEditingNoteText(e.target.value)}
                                          placeholder="Escribe el comentario de la actividad..."
                                          rows={3}
                                          className="w-full text-xs p-3 rounded-lg border-2 border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 bg-white leading-relaxed custom-scrollbar shadow-inner"
                                          autoFocus
                                        />
                                        <div className="flex items-center justify-end gap-2">
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setEditingNoteActivityId(null);
                                            }}
                                            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors"
                                            disabled={isSavingNote}
                                          >
                                            Cancelar
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleSaveInlineNote(act.id);
                                            }}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors disabled:opacity-50"
                                            disabled={isSavingNote}
                                          >
                                            {isSavingNote ? <RefreshCw size={12} className="animate-spin" /> : <Check size={13} />}
                                            <span>Guardar comentario</span>
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      act.notes ? (
                                        <div className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed p-2.5 bg-slate-50/70 rounded-lg border border-slate-100">
                                          {act.notes}
                                        </div>
                                      ) : (
                                        <div className="text-xs text-slate-400 italic p-2 bg-slate-50/40 rounded-lg border border-dashed border-slate-200">
                                          Esta actividad no tiene comentarios aún. Haz clic en "+ Añadir comentario" para escribir uno directamente.
                                        </div>
                                      )
                                    )}
                                  </div>
                                  
                                  {(() => {
                                    const history = activities.filter(a => {
                                      if (!a.completedAt) return false;
                                      if (a.id === act.id) return false;
                                      if (act.dealId && a.dealId === act.dealId) return true;
                                      if (!act.dealId && act.contactId && a.contactId === act.contactId) return true;
                                      if (!act.dealId && !act.contactId && act.accountId && a.accountId === act.accountId) return true;
                                      return false;
                                    }).sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime());

                                    if (history.length === 0) {
                                      return <p className="text-xs text-slate-400 italic">Sin otras actividades registradas con notas.</p>;
                                    }

                                    return (
                                      <div className="space-y-3">
                                        {history.map((h, hIdx) => (
                                          <div key={h.id || `hist-${hIdx}`} className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs relative shadow-xs hover:border-slate-300 transition-all group/hist">
                                            <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
                                              <div className="flex items-center gap-2 flex-wrap">
                                                <div className="font-bold text-slate-800 flex items-center gap-1.5 text-sm">
                                                  {getActivityIcon(h.activityType, 16)}
                                                  {getActivityTypeLabel(h.activityType)}
                                                </div>
                                                <span className="text-slate-400">&bull;</span>
                                                <div className="text-slate-500 font-medium flex items-center gap-1 text-xs">
                                                  <Calendar size={13} className="text-slate-400" />
                                                  {new Date(h.completedAt!).toLocaleDateString()} a las {new Date(h.completedAt!).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                                </div>
                                                {h.result && (
                                                  <span className="bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider border border-slate-200">
                                                    {getActivityResultLabel(h.result)}
                                                  </span>
                                                )}
                                              </div>

                                              {/* Botones de acción: ir a la actividad dueña del comentario o ver 360 */}
                                              <div className="flex items-center gap-1.5 shrink-0">
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setRecord360({ id: h.id, type: 'activity', accountId: h.accountId });
                                                  }}
                                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-emerald-700 bg-slate-50 hover:bg-emerald-50 rounded-lg border border-slate-200 hover:border-emerald-200 transition-colors shadow-2xs"
                                                  title="Ver trazabilidad completa de esta actividad en Visión 360°"
                                                >
                                                  <Target size={12} className="text-emerald-600" />
                                                  <span>Visión 360°</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setEditingActivity(h);
                                                    setShowActivityModal(true);
                                                  }}
                                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:text-blue-700 bg-slate-50 hover:bg-blue-50 rounded-lg border border-slate-200 hover:border-blue-200 transition-colors shadow-2xs"
                                                  title="Ir a esta actividad para verla o editarla en detalle"
                                                >
                                                  <ExternalLink size={12} className="text-blue-600" />
                                                  <span>Ir a actividad</span>
                                                </button>
                                              </div>
                                            </div>

                                            {/* Asunto de la actividad histórica */}
                                            <div className="text-slate-900 font-bold text-sm mb-1.5 flex items-center justify-between">
                                              <span>{h.subject}</span>
                                            </div>

                                            {/* Comentario / Nota de la actividad previa con edición directa */}
                                            <div className="mt-1">
                                              {editingNoteActivityId === h.id ? (
                                                <div className="space-y-2 mt-1">
                                                  <textarea
                                                    value={editingNoteText}
                                                    onChange={(e) => setEditingNoteText(e.target.value)}
                                                    placeholder="Escribe el comentario de esta actividad previa..."
                                                    rows={3}
                                                    className="w-full text-xs p-3 rounded-lg border-2 border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 bg-white leading-relaxed custom-scrollbar shadow-inner"
                                                    autoFocus
                                                  />
                                                  <div className="flex items-center justify-end gap-2">
                                                    <button
                                                      type="button"
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        setEditingNoteActivityId(null);
                                                      }}
                                                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors"
                                                      disabled={isSavingNote}
                                                    >
                                                      Cancelar
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleSaveInlineNote(h.id);
                                                      }}
                                                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors disabled:opacity-50"
                                                      disabled={isSavingNote}
                                                    >
                                                      {isSavingNote ? <RefreshCw size={12} className="animate-spin" /> : <Check size={13} />}
                                                      <span>Guardar comentario</span>
                                                    </button>
                                                  </div>
                                                </div>
                                              ) : (
                                                <div className="relative group/note">
                                                  {h.notes ? (
                                                    <div className="text-slate-700 whitespace-pre-wrap leading-relaxed text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-start justify-between gap-3">
                                                      <span className="flex-1">{h.notes}</span>
                                                      <button
                                                        type="button"
                                                        onClick={(e) => {
                                                          e.stopPropagation();
                                                          setEditingNoteActivityId(h.id);
                                                          setEditingNoteText(h.notes || '');
                                                        }}
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:text-blue-700 bg-white hover:bg-blue-50 rounded border border-slate-200 hover:border-blue-300 transition-all shrink-0 shadow-2xs"
                                                        title="Editar este comentario directamente aquí"
                                                      >
                                                        <Edit2 size={11} className="text-slate-500" />
                                                        <span>Editar</span>
                                                      </button>
                                                    </div>
                                                  ) : (
                                                    <div className="flex items-center justify-between text-xs text-slate-400 italic bg-slate-50/50 p-2 rounded-lg border border-dashed border-slate-200">
                                                      <span>Sin comentario registrado en esta actividad.</span>
                                                      <button
                                                        type="button"
                                                        onClick={(e) => {
                                                          e.stopPropagation();
                                                          setEditingNoteActivityId(h.id);
                                                          setEditingNoteText('');
                                                        }}
                                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                                                      >
                                                        <Plus size={11} />
                                                        <span>Añadir comentario</span>
                                                      </button>
                                                    </div>
                                                  )}
                                                </div>
                                              )}
                                            </div>

                                            {/* Pie con Responsable y acceso directo a edición */}
                                            <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
                                              <div className="flex items-center gap-1.5">
                                                <User size={13} className="text-slate-400" /> Por: {h.user?.name || h.userId}
                                              </div>
                                              {h.notes && editingNoteActivityId !== h.id && (
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setEditingNoteActivityId(h.id);
                                                    setEditingNoteText(h.notes || '');
                                                  }}
                                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-600 hover:underline transition-colors"
                                                >
                                                  <Edit2 size={11} />
                                                  <span>Editar comentario</span>
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    );
                                  })()}
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    ) : (
                      <tr><td colSpan={isBulkSelectionModeActivities ? 8 : 7} className="p-10 text-center text-slate-400 text-sm">No se encontraron actividades pendientes.</td></tr>
                    )}
                </tbody>
              </table>
            </div>
          )}

          {/* Floating Actions Bar for Selected Activities */}
          <AnimatePresence>
            {isBulkSelectionModeActivities && selectedActivities.size > 0 && (
              <motion.div
                key="floating-bulk-activities-bar"
                initial={{ y: 50, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 50, opacity: 0 }}
                className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#001c3a] text-white px-5 py-3 rounded-2xl shadow-2xl flex flex-wrap items-center gap-2.5 border border-slate-700/60 backdrop-blur-md"
              >
                <div className="flex items-center gap-2 pr-3 border-r border-slate-700">
                  <span className="w-6 h-6 rounded-full bg-blue-500 text-white text-xs font-bold flex items-center justify-center shadow-xs">
                    {selectedActivities.size}
                  </span>
                  <span className="text-xs font-semibold text-slate-200 whitespace-nowrap">
                    {selectedActivities.size === 1 ? 'actividad seleccionada' : 'actividades seleccionadas'}
                  </span>
                </div>

                {/* Reagendar */}
                <button
                  type="button"
                  onClick={() => setShowBulkRescheduleModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold transition-all hover:scale-105 active:scale-95 shadow-sm text-amber-300 hover:text-amber-200 cursor-pointer"
                  title="Reagendar fechas o desplazar días"
                >
                  <Calendar size={14} className="text-amber-400" />
                  <span>Reagendar</span>
                </button>

                {/* Editar en lote */}
                <button
                  type="button"
                  onClick={() => setShowBulkEditActivitiesModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold transition-all hover:scale-105 active:scale-95 shadow-sm text-sky-300 hover:text-sky-200 cursor-pointer"
                  title="Cambiar tipo, responsable, estado, notas o asunto"
                >
                  <Edit3 size={14} className="text-sky-400" />
                  <span>Editar en lote</span>
                </button>

                {/* Eliminar en lote */}
                <button
                  type="button"
                  onClick={() => setShowBulkDeleteConfirmModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600/80 hover:bg-red-600 text-xs font-bold transition-all hover:scale-105 active:scale-95 shadow-sm text-white cursor-pointer ml-1"
                  title="Eliminar las actividades seleccionadas permanentemente"
                >
                  <Trash2 size={14} />
                  <span>Eliminar ({selectedActivities.size})</span>
                </button>

                {/* Deseleccionar todo */}
                <button
                  type="button"
                  onClick={() => setSelectedActivities(new Set())}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer ml-1"
                  title="Deseleccionar todo"
                >
                  <X size={15} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {activeTab === 'deals' && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {/* Header */}
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-slate-800">Pipeline de Negocios</h2>
              <span className="bg-slate-200 text-slate-600 text-xs font-bold px-2 py-0.5 rounded-full">{filteredDeals.length}</span>
            </div>
            <div className="flex items-center gap-2">
              {/* View Toggle */}
              <div className="flex items-center bg-slate-100 rounded-xl p-1 border border-slate-200">
                <button
                  onClick={() => setDealsView('kanban')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                    dealsView === 'kanban' ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <LayoutGrid size={14} /> Kanban
                </button>
                <button
                  onClick={() => setDealsView('list')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                    dealsView === 'list' ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <FileText size={14} /> Lista
                </button>
              </div>
              <button
                onClick={async () => {
                  try {
                    // Fetch ALL data without any filters for the export
                    const [allDeals, allActivities] = await Promise.all([
                      dealsService.getAll({ search: debouncedSearchQuery, ...debouncedDealsFilters } as any),
                      activitiesService.getAll({})
                    ]);

                    const exportData = allDeals.map(deal => {
                      const dealActivities = allActivities.filter(a => a.dealId === deal.id);
                      const completed = dealActivities.filter(a => a.status === ActivityStatus.COMPLETED || !!a.completedAt);
                      
                      return {
                        ...deal,
                        totalActivities: dealActivities.length,
                        completedActivities: completed.length
                      };
                    });

                    let filtersInfo = '';
                    if (debouncedSearchQuery) filtersInfo += `Búsqueda: "${debouncedSearchQuery}" | `;
                    if (debouncedDealsFilters.stage) filtersInfo += `Etapa: ${debouncedDealsFilters.stage} | `;
                    if (debouncedDealsFilters.amountMin || debouncedDealsFilters.amountMax) filtersInfo += `Monto: ${debouncedDealsFilters.amountMin || '*'} a ${debouncedDealsFilters.amountMax || '*'} | `;
                    if (debouncedDealsFilters.startDate || debouncedDealsFilters.endDate) filtersInfo += `Creación: ${debouncedDealsFilters.startDate || '*'} a ${debouncedDealsFilters.endDate || '*'} | `;
                    if (debouncedDealsFilters.closeDateFrom || debouncedDealsFilters.closeDateTo) filtersInfo += `Cierre: ${debouncedDealsFilters.closeDateFrom || '*'} a ${debouncedDealsFilters.closeDateTo || '*'} | `;
                    if (debouncedDealsFilters.accountId) filtersInfo += `Filtro Empresa Aplicado | `;
                    if (debouncedDealsFilters.contactId) filtersInfo += `Filtro Contacto Aplicado | `;
                    if (debouncedDealsFilters.userId) filtersInfo += `Filtro Responsable Aplicado | `;
                    filtersInfo = filtersInfo ? filtersInfo.slice(0, -3) : 'Todos (Total histórico)';
                    
                    await exportDealsKpiToExcel(exportData, filtersInfo);
                  } catch (err) {
                    console.error(err);
                  }
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-emerald-600 text-white hover:bg-emerald-700 shadow-md active:scale-95"
              >
                <Download size={16} /> Excel
              </button>
              <button onClick={() => { setEditingDeal({ stage: DealStage.LEAD, userId: user?.id || '' }); setShowDealModal(true); }} className="px-4 py-2 bg-secondary text-white rounded-xl font-bold text-sm hover:bg-secondary-container flex items-center gap-2">
                <Plus size={16} />
                Nuevo Negocio
              </button>
            </div>
          </div>

          {/* KANBAN VIEW */}
          {dealsView === 'kanban' && (
            <div className="bg-slate-50/50 rounded-2xl border border-slate-200/60 p-4 overflow-x-auto hide-scrollbar min-h-[600px]" onClick={() => setHighlightedDealId(null)}>
              <div className="flex gap-4 h-full min-w-max pb-4">
                {DEAL_STAGES.map(stage => (
                  <div 
                    key={stage.value} 
                    className="w-80 shrink-0 flex flex-col bg-slate-100/80 rounded-xl p-3 border border-slate-200/50"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const dealId = e.dataTransfer.getData('dealId');
                      if (dealId) handleDealDrop(dealId, stage.value);
                    }}
                  >
                    <div className="flex items-center justify-between mb-4 px-2">
                      <h3 className="font-bold text-slate-700 text-sm flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${stage.color}`}></div> {stage.label}
                      </h3>
                      <span className="bg-slate-200 text-slate-600 text-xs font-bold px-2 py-0.5 rounded-full">
                        {filteredDeals.filter(d => d.stage === stage.value).length}
                      </span>
                    </div>
                    <div className="flex flex-col gap-3 min-h-[100px]">
                      {filteredDeals.filter(d => d.stage === stage.value).map(deal => (
                        <div 
                          key={deal.id}
                          id={`deal-card-${deal.id}`}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('dealId', deal.id)}
                          onClick={(e) => { e.stopPropagation(); setRecord360({ id: deal.id, type: 'deal', accountId: deal.accountId }); }}
                          onDoubleClick={(e) => { e.stopPropagation(); setRecord360({ id: deal.id, type: 'deal', accountId: deal.accountId }); }}
                          className={`bg-white p-4 rounded-xl border transition-all duration-300 cursor-grab active:cursor-grabbing group ${
                            highlightedDealId === deal.id 
                              ? 'border-amber-400 shadow-[0_0_0_3px_rgba(251,191,36,0.3)] bg-amber-50/40 ring-1 ring-amber-400 z-10 relative'
                              : `border-slate-200 shadow-sm hover:shadow-md ${stage.value === DealStage.WON ? 'bg-emerald-50 border-emerald-200' : stage.value === DealStage.LOST ? 'bg-red-50 border-red-200' : ''}`
                          }`}
                        >
                          <div className="flex justify-between items-start mb-1">
                            <div className="text-xs font-bold text-blue-600 truncate mr-2">{deal.account?.name || 'Empresa Desconocida'}</div>
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1 bg-white shadow-sm border border-slate-100 rounded-lg p-1">
                              {deal.quotations && deal.quotations.length > 0 ? (
                                <button onClick={(e) => { e.stopPropagation(); setActiveTab('quotations'); setViewingQuotationId(deal.quotations![0].id); }} className="p-1 text-purple-600 hover:text-purple-700 rounded hover:bg-purple-50" title="Ver Cotización"><FileText size={12} /></button>
                              ) : (
                                <button onClick={(e) => { e.stopPropagation(); setCreatingQuotationForDeal(deal); setShowQuotationModal(true); }} className="p-1 text-slate-400 hover:text-purple-600 rounded hover:bg-purple-50" title="Crear Cotización Manual"><FileText size={12} /></button>
                              )}

                              <button onClick={(e) => { e.stopPropagation(); setEditingDeal(deal); setShowDealModal(true); }} className="p-1 text-slate-400 hover:text-secondary rounded hover:bg-red-50"><Edit2 size={12} /></button>
                              <button onClick={(e) => { e.stopPropagation(); setDeletingId({ id: deal.id, type: 'deal' }); }} className="p-1 text-slate-400 hover:text-red-500 rounded hover:bg-red-50"><Trash2 size={12} /></button>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-bold text-slate-800 text-sm break-all">{deal.name}</h4>
                            {deal.quotations && deal.quotations.length > 0 && (
                              <div className="shrink-0 flex items-center gap-1 text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-md font-bold" title="Cotización creada">
                                <FileText size={10} />
                                Cotizado
                              </div>
                            )}
                          </div>
                          {deal.businessLine && (
                            <div className="mb-2">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700">
                                {deal.businessLine.name}
                              </span>
                            </div>
                          )}
                          <div className="text-xs text-slate-500 flex items-start justify-between">
                            <div className="flex flex-col gap-1">
                              <span className={`font-bold ${stage.value === DealStage.WON ? 'text-emerald-600' : stage.value === DealStage.LOST ? 'text-red-600' : ''}`}>
                                {deal.amount != null ? new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(deal.amount) : '-'}
                              </span>
                              {deal.probability != null && (
                                <span className="text-[10px] font-medium flex items-center gap-1 text-slate-500">
                                  <Target size={12} className="text-slate-400" /> {deal.probability}% Prob.
                                </span>
                              )}
                            </div>
                            {deal.closeDate && (
                              <span className="flex items-center gap-1 mt-0.5"><Clock size={12}/> {new Date(deal.closeDate).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LIST VIEW */}
          {dealsView === 'list' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden" onClick={() => setHighlightedDealId(null)}>
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-left text-sm min-w-[1200px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wide">Negocio</th>
                    <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wide">Empresa</th>
                    <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wide">Contacto</th>
                      <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wide whitespace-nowrap">Etapa</th>
                      <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wide whitespace-nowrap">Monto</th>
                      <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wide whitespace-nowrap">Prob.</th>
                      <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wide whitespace-nowrap">Responsable</th>
                      <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wide whitespace-nowrap">Línea de Negocio</th>
                      <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wide whitespace-nowrap">Cierre</th>
                      <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wide text-right whitespace-nowrap">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence>
                    {filteredDeals.length > 0 ? filteredDeals.map((deal) => {
                      const stageInfo = DEAL_STAGES.find(s => s.value === deal.stage);
                      return (
                        <motion.tr
                          key={deal.id}
                          id={`deal-card-${deal.id}`}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className={`border-b border-slate-100 group cursor-pointer transition-all duration-300 ${
                            highlightedDealId === deal.id
                              ? 'bg-amber-50 shadow-[inset_4px_0_0_0_rgba(251,191,36,1)] relative z-10'
                              : 'hover:bg-slate-50'
                          }`}
                          onClick={(e) => { e.stopPropagation(); setRecord360({ id: deal.id, type: 'deal', accountId: deal.accountId }); }}
                          onDoubleClick={(e) => { e.stopPropagation(); setRecord360({ id: deal.id, type: 'deal', accountId: deal.accountId }); }}
                        >
                          <td className="p-4">
                            <div className="flex items-center gap-2 font-bold text-slate-800">
                              {deal.name}
                              {deal.quotations && deal.quotations.length > 0 && (
                                <div className="shrink-0 flex items-center gap-1 text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-md font-bold" title="Cotización creada">
                                  <FileText size={10} />
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="p-4 text-sm text-blue-600 font-medium">{deal.account?.name || '-'}</td>
                          <td className="p-4 text-sm text-slate-500 whitespace-nowrap">{deal.contact?.name || '-'}</td>
                            <td className="p-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100">
                              <div className={`w-1.5 h-1.5 rounded-full ${stageInfo?.color || 'bg-slate-400'}`}></div>
                              <span className="text-slate-700">{stageInfo?.label || deal.stage}</span>
                            </span>
                          </td>
                          <td className="p-4 text-sm font-bold">
                            <span className={`${deal.stage === DealStage.WON ? 'text-emerald-600' : deal.stage === DealStage.LOST ? 'text-red-500' : 'text-slate-800'}`}>
                              {deal.amount != null ? new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(deal.amount) : '-'}
                            </span>
                          </td>
                          <td className="p-4 text-sm text-slate-500 whitespace-nowrap">
                            {deal.probability != null ? (
                  <span className="flex items-center gap-1 font-medium"><Target size={12} className="text-slate-400" /> {deal.probability}%</span>
                            ) : <span className="text-slate-300">-</span>}
                          </td>
                          <td className="p-4 text-sm text-slate-500 font-medium">
                            {deal.user ? deal.user.name : <span className="text-slate-300">-</span>}
                          </td>
                          <td className="p-4">
                            {deal.businessLine ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700">
                                {deal.businessLine.name}
                              </span>
                            ) : <span className="text-slate-300">-</span>}
                          </td>
                          <td className="p-4 text-xs text-slate-500">
                            {deal.closeDate ? (
                              <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(deal.closeDate).toLocaleDateString()}</span>
                            ) : <span className="text-slate-300">-</span>}
                          </td>
                          <td className="p-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all">
                              {deal.quotations && deal.quotations.length > 0 ? (
                                <button onClick={(e) => { e.stopPropagation(); setActiveTab('quotations'); setViewingQuotationId(deal.quotations![0].id); }} className="p-2 text-purple-600 hover:text-purple-700 bg-purple-50 border border-purple-200 rounded-lg hover:shadow active:scale-95 transition-all" title="Ver Cotización">
                                  <FileText size={16} />
                                </button>
                              ) : (
                                <button onClick={(e) => { e.stopPropagation(); setCreatingQuotationForDeal(deal); setShowQuotationModal(true); }} className="p-2 text-slate-400 hover:text-purple-600 bg-white border border-slate-200 rounded-lg hover:shadow hover:border-purple-200 active:scale-95 transition-all" title="Crear Cotización Manual">
                                  <FileText size={16} />
                                </button>
                              )}

                              <button onClick={(e) => { e.stopPropagation(); setRecord360({ id: deal.id, type: 'deal', accountId: deal.accountId }); }} className="p-2 text-slate-400 hover:text-secondary bg-white border border-slate-200 rounded-lg hover:shadow active:scale-95" title="Ver historial">
                                <Calendar size={14} />
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); setEditingDeal(deal); setShowDealModal(true); }} className="p-2 text-slate-400 hover:text-secondary bg-white border border-slate-200 rounded-lg hover:shadow active:scale-95" title="Editar">
                                <Edit2 size={14} />
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); setDeletingId({ id: deal.id, type: 'deal' }); }} className="p-2 text-slate-400 hover:text-red-600 bg-white border border-slate-200 rounded-lg hover:bg-red-50 active:scale-95" title="Eliminar">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    }) : (
                      <tr>
                        <td colSpan={9} className="p-10 text-center text-slate-400 text-sm">No se encontraron negocios.</td>
                      </tr>
                    )}
                  </AnimatePresence>
                </tbody>
                </table>
                </div>
            </div>
          )}
        </motion.div>
      )}

      {activeTab === 'quotations' && (
        viewingQuotationId ? (
          <QuotationDetailView
            quotationId={viewingQuotationId}
            onBack={() => setViewingQuotationId(null)}
            onDeleted={() => {
              setViewingQuotationId(null);
              fetchData();
            }}
            businessLines={businessLines}
            users={users}
          />
        ) : (
          <QuotationListView 
              businessLines={businessLines}
              users={users}
              onViewDetail={setViewingQuotationId}
              onCreateNew={() => { setCreatingQuotationForDeal(null); setShowQuotationModal(true); }}
              onDoubleClickQuotation={(id, accountId) => setRecord360({ id, type: 'quotation', accountId })}
              searchQuery={debouncedSearchQuery}
              filters={debouncedQuotationsFilters}
            />
        )
      )}

      {activeTab === 'reports' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-full min-h-[600px]">
          <CrmReportsView users={users} />
        </motion.div>
      )}

      {activeTab === 'library' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-full min-h-[600px]">
          <LibraryView />
        </motion.div>
      )}

      {(activeTab === 'accounts' || activeTab === 'contacts') && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl shadow-sm border border-slate-200/60 overflow-hidden relative z-10"
        >
          {/* Header Action Bar */}
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
            <div className="flex flex-col md:flex-row items-start md:items-center gap-4 flex-1 w-full">
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 whitespace-nowrap">
                {activeTab === 'accounts' ? <Building2 size={20} className="text-blue-600"/> : <Users size={20} className="text-blue-600"/>}
                {activeTab === 'accounts' ? 'Listado de Empresas' : 'Directorio de Contactos'}
              </h2>
              
                                                        {activeTab === 'accounts' && (
                <div className="flex flex-wrap items-center gap-2">
                  <SectorMultiSelect 
                    selectedSectors={accountsFilters.sectors}
                    onChange={(sectors) => setAccountsFilters({...accountsFilters, sectors})}
                    sectors={sectorsList}
                    onOpenManageModal={() => setShowManageSectorsModal(true)}
                  />
                  <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-sm flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Actividades:</span>
                    <select 
                      value={accountsFilters.activityStatus} 
                      onChange={(e) => setAccountsFilters({...accountsFilters, activityStatus: e.target.value})} 
                      className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none cursor-pointer pr-2"
                    >
                      <option value="ALL">Todas</option>
                      <option value="NO_ACTIVITIES">Sin actividades</option>
                      <option value="PLANNED">En planeación</option>
                      <option value="COMPLETED">Completadas</option>
                    </select>
                  </div>

                  <button 
                    onClick={() => setShowMoreAccountsFilters(!showMoreAccountsFilters)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold transition-all border ${showMoreAccountsFilters ? 'bg-slate-200 text-slate-700 border-slate-300' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'} shadow-sm`}
                  >
                    <Filter size={14} /> Más filtros
                  </button>
                  
                  {(accountsFilters.name || accountsFilters.cif || accountsFilters.city || accountsFilters.email || accountsFilters.phone || accountsFilters.startDate || accountsFilters.endDate || accountsFilters.sector || (accountsFilters.sectors && accountsFilters.sectors.length > 0) || accountsFilters.activityStatus !== 'ALL') && (
                    <button 
                      onClick={() => setAccountsFilters({ name: '', cif: '', sector: '', sectors: [], city: '', email: '', phone: '', startDate: '', endDate: '', activityStatus: 'ALL', orderBy: 'createdAt', orderDir: 'desc' })}
                      className="text-xs font-medium text-slate-500 hover:text-red-600 underline ml-2 transition-colors"
                    >
                      Limpiar filtros
                    </button>
                  )}
                </div>
              )}

                                          {activeTab === 'contacts' && (
                <div className="flex flex-wrap items-center gap-2">
                  <SectorMultiSelect 
                    selectedSectors={contactsFilters.sectors}
                    onChange={(sectors) => setContactsFilters({...contactsFilters, sectors})}
                    sectors={sectorsList}
                    onOpenManageModal={() => setShowManageSectorsModal(true)}
                  />
                  <div className={`border rounded-xl px-3 py-1.5 shadow-sm flex items-center gap-2 transition-colors ${
                    contactsFilters.commercialStatus === 'ONLY_PROSPECTS'
                      ? 'bg-sky-50 border-sky-300 text-sky-900'
                      : contactsFilters.commercialStatus === 'ONLY_CLIENTS'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : contactsFilters.commercialStatus === 'ONLY_DO_NOT_CALL'
                      ? 'bg-red-50 border-red-300 text-red-900'
                      : 'bg-white border-slate-200'
                  }`}>
                    <span className="text-xs font-semibold text-slate-500 uppercase">Tipo:</span>
                    <select 
                      value={contactsFilters.commercialStatus} 
                      onChange={(e) => setContactsFilters({...contactsFilters, commercialStatus: e.target.value})} 
                      className="text-sm font-bold text-slate-800 bg-transparent border-none focus:outline-none cursor-pointer pr-2"
                    >
                      <option value="ALL">Todos</option>
                      <option value="ONLY_PROSPECTS">🎯 Solo Prospectos (No clientes)</option>
                      <option value="ONLY_CLIENTS">⭐ Ya son Clientes</option>
                      <option value="ONLY_DO_NOT_CALL">🚫 No llamar / Descartados</option>
                    </select>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-sm flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Actividades:</span>
                    <select 
                      value={contactsFilters.activityStatus} 
                      onChange={(e) => setContactsFilters({...contactsFilters, activityStatus: e.target.value})} 
                      className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none cursor-pointer pr-2"
                    >
                      <option value="ALL">Todas</option>
                      <option value="NO_ACTIVITIES">Sin actividades</option>
                      <option value="PLANNED">En planeación</option>
                      <option value="COMPLETED">Completadas</option>
                    </select>
                  </div>

                  <button 
                    onClick={() => setShowMoreContactsFilters(!showMoreContactsFilters)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold transition-all border ${showMoreContactsFilters ? 'bg-slate-200 text-slate-700 border-slate-300' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'} shadow-sm`}
                  >
                    <Filter size={14} /> Más filtros
                  </button>
                  
                  {(contactsFilters.name || contactsFilters.email || contactsFilters.phone || contactsFilters.position || contactsFilters.accountId || contactsFilters.sector || (contactsFilters.sectors && contactsFilters.sectors.length > 0) || contactsFilters.startDate || contactsFilters.endDate || contactsFilters.activityStatus !== 'ALL' || contactsFilters.commercialStatus !== 'ALL') && (
                    <button 
                      onClick={() => setContactsFilters({ name: '', email: '', phone: '', position: '', accountId: '', sector: '', sectors: [], startDate: '', endDate: '', activityStatus: 'ALL', commercialStatus: 'ALL', orderBy: 'createdAt', orderDir: 'desc' })}
                      className="text-xs font-medium text-slate-500 hover:text-red-600 underline ml-2 transition-colors"
                    >
                      Limpiar filtros
                    </button>
                  )}
                </div>
              )}
            </div>
            
            <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto mt-2 xl:mt-0 justify-start xl:justify-end">
              {activeTab === 'accounts' && (
                <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1 shadow-sm">
                  <span className="text-xs font-semibold text-slate-500 uppercase hidden sm:inline">Ordenar por:</span>
                  <select 
                    value={`${accountsFilters.orderBy}-${accountsFilters.orderDir}`}
                    onChange={(e) => {
                      const [orderBy, orderDir] = e.target.value.split('-');
                      setAccountsFilters(prev => ({ ...prev, orderBy, orderDir: orderDir as 'asc' | 'desc' }));
                    }}
                    className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none cursor-pointer"
                  >
                    <option value="createdAt-desc">Más recientes</option>
                    <option value="createdAt-asc">Más antiguas</option>
                    <option value="name-asc">Nombre (A-Z)</option>
                    <option value="name-desc">Nombre (Z-A)</option>
                  </select>
                </div>
              )}

              {activeTab === 'contacts' && (
                <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1 shadow-sm">
                  <span className="text-xs font-semibold text-slate-500 uppercase hidden sm:inline">Ordenar por:</span>
                  <select 
                    value={`${contactsFilters.orderBy}-${contactsFilters.orderDir}`}
                    onChange={(e) => {
                      const [orderBy, orderDir] = e.target.value.split('-');
                      setContactsFilters(prev => ({ ...prev, orderBy, orderDir: orderDir as 'asc' | 'desc' }));
                    }}
                    className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none cursor-pointer"
                  >
                    <option value="createdAt-desc">Más recientes</option>
                    <option value="createdAt-asc">Más antiguos</option>
                    <option value="name-asc">Nombre (A-Z)</option>
                    <option value="name-desc">Nombre (Z-A)</option>
                  </select>
                </div>
              )}

              {activeTab === 'accounts' && (
                <button
                  onClick={async () => {
                    try {
                      // Fetch ALL data without any filters for the export
                      const [allAccounts, allActivities, allDeals, allProjects] = await Promise.all([
                        accountsService.getAll({ search: debouncedSearchQuery, ...debouncedAccountsFilters }),
                        activitiesService.getAll({}),
                        dealsService.getAll({} as any),
                        projectsService.getAll()
                      ]);

                      const exportData = allAccounts.map(acc => {
                        const accActivities = allActivities.filter(a => a.accountId === acc.id);
                        const planned = accActivities.filter(a => a.status === ActivityStatus.PLANNED && !a.completedAt);
                        const completed = accActivities.filter(a => a.status === ActivityStatus.COMPLETED || !!a.completedAt);
                        const accDeals = allDeals.filter(d => d.accountId === acc.id);
                        
                        return {
                          id: acc.id,
                          name: acc.name,
                          sector: acc.sector || 'Sin Sector',
                          isContacted: accActivities.length > 0,
                          totalActivities: accActivities.length,
                          completedActivities: completed.length,
                          plannedWithDate: planned.filter(a => a.date).length,
                          plannedWithoutDate: planned.filter(a => !a.date).length,
                          breakdown: {
                            calls: accActivities.filter(a => a.activityType === ActivityType.CALL || a.activityType === ActivityType.LLAMADA).length,
                            emails: accActivities.filter(a => a.activityType === ActivityType.EMAIL).length,
                            meetings: accActivities.filter(a => a.activityType === ActivityType.REUNION_COMERCIAL || a.activityType === ActivityType.REUNION_SEGUIMIENTO).length
                          },
                          activeProjects: (allProjects || []).filter(p => p.accountId === acc.id && p.status !== 'COMPLETED').length,
                          totalQuoted: accDeals.reduce((sum, d) => sum + (d.amount || 0), 0),
                          activeDeals: accDeals.filter(d => d.stage !== DealStage.WON && d.stage !== DealStage.LOST).length,
                          pipelineAmount: accDeals.filter(d => d.stage !== DealStage.WON && d.stage !== DealStage.LOST).reduce((sum, d) => sum + (d.amount || 0), 0),
                          lastContactDate: accActivities.length ? accActivities.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0].createdAt : null,
                          nextContactDate: planned.length ? planned.sort((a,b) => new Date(a.date || '').getTime() - new Date(b.date || '').getTime())[0].date : null,
                          contactsFollowedUp: acc.contacts?.map(c => c.name) || []
                        };
                      });

                      const filtersInfo = 'Todos (Total histórico)';
                      await exportAccountsKpiToExcel(exportData, filtersInfo);
                    } catch (err) {
                      console.error(err);
                      showNotification('Error al exportar el informe de empresas', 'error');
                    }
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-emerald-600 text-white hover:bg-emerald-700 shadow-md active:scale-95"
                >
                  <Download size={16} /> Excel
                </button>
              )}

              {activeTab === 'contacts' && (
                <button
                  onClick={async () => {
                    try {
                      // Fetch ALL data without any filters for the export
                      const [allContacts, allActivities] = await Promise.all([
                        contactsService.getAll({ search: debouncedSearchQuery, ...debouncedContactsFilters }),
                        activitiesService.getAll({})
                      ]);

                      const exportData = allContacts.map(contact => {
                        const contactActivities = allActivities.filter(a => a.contactId === contact.id);
                        const planned = contactActivities.filter(a => a.status === ActivityStatus.PLANNED && !a.completedAt);
                        const completed = contactActivities.filter(a => a.status === ActivityStatus.COMPLETED || !!a.completedAt);
                        
                        return {
                          id: contact.id,
                          name: contact.name,
                          email: contact.email,
                          position: contact.position || 'Sin Cargo',
                          phone: contact.phone,
                          accountName: contact.account?.name || 'Desconocida',
                          totalActivities: contactActivities.length,
                          completedActivities: completed.length,
                          plannedWithDate: planned.filter(a => a.date).length,
                          plannedWithoutDate: planned.filter(a => !a.date).length,
                          breakdown: {
                            calls: contactActivities.filter(a => a.activityType === ActivityType.CALL || a.activityType === ActivityType.LLAMADA).length,
                            emails: contactActivities.filter(a => a.activityType === ActivityType.EMAIL).length,
                            meetings: contactActivities.filter(a => a.activityType === ActivityType.REUNION_COMERCIAL || a.activityType === ActivityType.REUNION_SEGUIMIENTO).length
                          },
                          lastContactDate: contactActivities.length ? contactActivities.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0].createdAt : null,
                          nextContactDate: planned.length ? planned.sort((a,b) => new Date(a.date || '').getTime() - new Date(b.date || '').getTime())[0].date : null
                        };
                      });

                      let filtersInfo = '';
                      if (debouncedSearchQuery) filtersInfo += `Búsqueda: "${debouncedSearchQuery}" | `;
                      if (debouncedContactsFilters.sectors && debouncedContactsFilters.sectors.length > 0) {
                        filtersInfo += `Sectores: ${debouncedContactsFilters.sectors.join(', ')} | `;
                      } else if (debouncedContactsFilters.sector) {
                        filtersInfo += `Sector: ${debouncedContactsFilters.sector} | `;
                      }
                      if (debouncedContactsFilters.accountId) filtersInfo += `Filtro Empresa Aplicado | `;
                      if (debouncedContactsFilters.position) filtersInfo += `Cargo: ${debouncedContactsFilters.position} | `;
                      if (debouncedContactsFilters.activityStatus && debouncedContactsFilters.activityStatus !== 'ALL') filtersInfo += `Actividades: ${debouncedContactsFilters.activityStatus} | `;
                      if (debouncedContactsFilters.startDate || debouncedContactsFilters.endDate) filtersInfo += `Creación: ${debouncedContactsFilters.startDate || '*'} a ${debouncedContactsFilters.endDate || '*'} | `;
                      filtersInfo = filtersInfo ? filtersInfo.slice(0, -3) : 'Todos (Total histórico)';
                      
                      await exportContactsKpiToExcel(exportData, filtersInfo);
                    } catch (err) {
                      console.error(err);
                      showNotification('Error al exportar el informe de contactos', 'error');
                    }
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-emerald-600 text-white hover:bg-emerald-700 shadow-md active:scale-95"
                >
                  <Download size={16} /> Excel
                </button>
              )}

              {(activeTab === 'accounts' || activeTab === 'contacts') && (
                <>
                  <input
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={handleExcelImport}
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLoading}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-[#001c3a] text-white hover:bg-blue-900 shadow-md active:scale-95 ${isLoading ? 'opacity-50 cursor-wait' : ''}`}
                  >
                    <Download size={16} className="rotate-180" /> Importar
                  </button>
                </>
              )}

              <button
                onClick={() => {
                  if (activeTab === 'accounts') {
                    setEditingAccount({ name: '' });
                    setShowAccountModal(true);
                  } else {
                    if (accounts.length === 0) {
                      showNotification('Debes crear al menos una empresa antes', 'error');
                      return;
                    }
                    setEditingContact({ accountId: accounts[0].id, name: '', email: '', phone: '' });
                    setShowContactModal(true);
                  }
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-[#001c3a] text-white hover:bg-slate-800 shadow-md active:scale-95"
              >
                <Plus size={16} /> Nuevo {activeTab === 'accounts' ? 'Registro' : 'Contacto'}
              </button>
              {activeTab === 'accounts' && (
                <button
                  onClick={toggleBulkSelectionMode}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm active:scale-95 ${
                    isBulkSelectionMode 
                      ? 'bg-blue-100 text-blue-700 border border-blue-200 hover:bg-blue-200' 
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <CheckSquare size={16} /> 
                  {isBulkSelectionMode ? 'Cancelar Selección' : 'Selección Múltiple'}
                </button>
              )}

              {isBulkSelectionMode && selectedAccounts.size === 2 && activeTab === 'accounts' && (
                <button
                  onClick={() => {
                    const [idA, idB] = Array.from(selectedAccounts);
                    const accA = accounts.find(a => a.id === idA);
                    const accB = accounts.find(a => a.id === idB);
                    if (accA && accB) handleOpenMergeAccounts(accA, accB);
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-indigo-600 text-white hover:bg-indigo-700 shadow-md active:scale-95"
                >
                  <GitMerge size={16} /> Fusionar empresas (2)
                </button>
              )}

              {isBulkSelectionMode && selectedAccounts.size > 0 && activeTab === 'accounts' && (
                <button
                  onClick={() => setShowBulkActivityModal(true)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-emerald-600 text-white hover:bg-emerald-700 shadow-md active:scale-95"
                >
                  <Wand2 size={16} /> Crear Plan ({selectedAccounts.size})
                </button>
              )}

              {activeTab === 'contacts' && (
                <button
                  onClick={toggleBulkSelectionMode}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm active:scale-95 ${
                    isBulkSelectionModeContacts 
                      ? 'bg-blue-100 text-blue-700 border border-blue-200 hover:bg-blue-200' 
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <CheckSquare size={16} /> 
                  {isBulkSelectionModeContacts ? 'Cancelar Selección' : 'Selección Múltiple'}
                </button>
              )}

              {isBulkSelectionModeContacts && selectedContacts.size === 2 && activeTab === 'contacts' && (
                <button
                  onClick={() => {
                    const [idA, idB] = Array.from(selectedContacts);
                    const conA = contacts.find(c => c.id === idA);
                    const conB = contacts.find(c => c.id === idB);
                    if (conA && conB) handleOpenMergeContacts(conA, conB);
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-indigo-600 text-white hover:bg-indigo-700 shadow-md active:scale-95"
                >
                  <GitMerge size={16} /> Fusionar contactos (2)
                </button>
              )}

              {isBulkSelectionModeContacts && selectedContacts.size > 0 && activeTab === 'contacts' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleBulkSetContactTag('CLIENT')}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 shadow-xs active:scale-95 cursor-pointer"
                    title="Marcar los contactos seleccionados como Ya es Cliente (para no prospectarlos)"
                  >
                    <Star size={14} className="fill-emerald-600 text-emerald-600" />
                    <span>Marcar Cliente ({selectedContacts.size})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkSetContactTag('DO_NOT_CALL')}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 shadow-xs active:scale-95 cursor-pointer"
                    title="Marcar los contactos seleccionados como No llamar"
                  >
                    <Ban size={14} className="text-red-600" />
                    <span>No llamar ({selectedContacts.size})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkSetContactTag('PROSPECT')}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 shadow-xs active:scale-95 cursor-pointer"
                    title="Restablecer los contactos seleccionados como Prospectos"
                  >
                    <span>Marcar Prospecto</span>
                  </button>
                  {(() => {
                    const nonProspectIdsInSelection = Array.from(selectedContacts).filter(id => {
                      const c = contacts.find(x => x.id === id);
                      if (!c) return false;
                      return getContactCommercialStatus(c, deals, activities).status !== 'PROSPECT';
                    });
                    if (nonProspectIdsInSelection.length === 0) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          const next = new Set(selectedContacts);
                          nonProspectIdsInSelection.forEach(id => next.delete(id));
                          setSelectedContacts(next);
                          toast.success(`Se quitaron ${nonProspectIdsInSelection.length} clientes/no llamar de la selección`);
                        }}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 shadow-xs active:scale-95 cursor-pointer"
                        title="Quitar de la selección a los que ya son clientes o no llamar antes de crear el plan"
                      >
                        <span>Excluir clientes ({nonProspectIdsInSelection.length})</span>
                      </button>
                    );
                  })()}
                  <button
                    onClick={() => setShowBulkActivityModal(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all bg-emerald-600 text-white hover:bg-emerald-700 shadow-md active:scale-95"
                  >
                    <Wand2 size={16} /> Crear Plan ({selectedContacts.size})
                  </button>
                </>
              )}
            </div>
          </div>

          <AnimatePresence>
            {activeTab === 'accounts' && showMoreAccountsFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden border-b border-slate-100 bg-slate-50/30"
              >
                <div className="flex flex-wrap items-center gap-4 p-4">
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[200px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Nombre:</span>
                    <input type="text" value={accountsFilters.name} onChange={(e) => setAccountsFilters({...accountsFilters, name: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none w-full placeholder-slate-400" placeholder="Buscar por nombre..." />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[150px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase">CIF:</span>
                    <input type="text" value={accountsFilters.cif} onChange={(e) => setAccountsFilters({...accountsFilters, cif: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none w-full placeholder-slate-400" placeholder="CIF..." />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[150px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Ciudad:</span>
                    <input type="text" value={accountsFilters.city} onChange={(e) => setAccountsFilters({...accountsFilters, city: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none w-full placeholder-slate-400" placeholder="Ej. Madrid" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[200px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Email:</span>
                    <input type="text" value={accountsFilters.email} onChange={(e) => setAccountsFilters({...accountsFilters, email: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none w-full placeholder-slate-400" placeholder="correo@empresa.com" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[150px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Teléfono:</span>
                    <input type="text" value={accountsFilters.phone} onChange={(e) => setAccountsFilters({...accountsFilters, phone: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none w-full placeholder-slate-400" placeholder="Teléfono..." />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[280px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase shrink-0">Creación:</span>
                    <input type="date" value={accountsFilters.startDate} onChange={(e) => setAccountsFilters({...accountsFilters, startDate: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none flex-1" />
                    <span className="text-slate-400">-</span>
                    <input type="date" value={accountsFilters.endDate} onChange={(e) => setAccountsFilters({...accountsFilters, endDate: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none flex-1" />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {activeTab === 'contacts' && showMoreContactsFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden border-b border-slate-100 bg-slate-50/30"
              >
                <div className="flex flex-wrap items-center gap-4 p-4">
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[200px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Nombre:</span>
                    <input type="text" value={contactsFilters.name} onChange={(e) => setContactsFilters({...contactsFilters, name: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none w-full placeholder-slate-400" placeholder="Buscar por nombre..." />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[200px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Email:</span>
                    <input type="text" value={contactsFilters.email} onChange={(e) => setContactsFilters({...contactsFilters, email: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none w-full placeholder-slate-400" placeholder="correo@..." />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[150px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Teléfono:</span>
                    <input type="text" value={contactsFilters.phone} onChange={(e) => setContactsFilters({...contactsFilters, phone: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none w-full placeholder-slate-400" placeholder="Teléfono..." />
                  </div>
                  <div className="flex-1 min-w-[210px]">
                    <SearchableAccountFilter
                      value={contactsFilters.accountId || 'ALL'}
                      onChange={(id) => setContactsFilters({...contactsFilters, accountId: id === 'ALL' ? '' : id})}
                      accounts={accounts}
                      placeholder="Todas las empresas"
                    />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[150px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Cargo:</span>
                    <input type="text" placeholder="Ej: Gerente" value={contactsFilters.position} onChange={(e) => setContactsFilters({...contactsFilters, position: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none w-full placeholder-slate-400" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-2 flex-1 min-w-[280px]">
                    <span className="text-xs font-semibold text-slate-500 uppercase shrink-0">Creación:</span>
                    <input type="date" value={contactsFilters.startDate} onChange={(e) => setContactsFilters({...contactsFilters, startDate: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none flex-1" />
                    <span className="text-slate-400">-</span>
                    <input type="date" value={contactsFilters.endDate} onChange={(e) => setContactsFilters({...contactsFilters, endDate: e.target.value})} className="text-sm font-medium text-slate-700 bg-transparent border-none focus:outline-none flex-1" />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* LOADING STATE */}
          {isLoading && (activeTab === 'accounts' ? accounts.length === 0 : contacts.length === 0) ? (
            <div className="p-16 flex flex-col items-center justify-center text-slate-400">
              <RefreshCw size={32} className="animate-spin mb-4 text-[#001c3a]/50" />
              <p className="font-medium text-sm">Cargando datos comerciales...</p>
            </div>
          ) : (
          <div className="overflow-x-auto custom-scrollbar">
            
            {/* DATA TABLE: ACCOUNTS */}
            {activeTab === 'accounts' && (
              <>
              {isBulkSelectionMode && (
                <div className="px-5 py-2.5 bg-blue-50/80 border-b border-blue-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-blue-900 font-medium">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#001c3a] text-white font-bold">
                      {selectedAccounts.size} / {filteredAccounts.length}
                    </span>
                    <span>empresas seleccionadas</span>
                    <span className="hidden md:inline-block text-blue-700/80 ml-2">
                      💡 <strong>Shift + Clic</strong> entre dos filas para seleccionar todo el rango de golpe
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-500 uppercase mr-1">Selección rápida:</span>
                    <button
                      type="button"
                      onClick={togglePageAccounts}
                      className="px-2.5 py-1 rounded-md bg-white border border-blue-200 text-blue-700 font-bold hover:bg-blue-100 transition-colors shadow-2xs cursor-pointer"
                      title="Seleccionar o deseleccionar las empresas de esta página"
                    >
                      Página actual ({paginatedAccounts.length})
                    </button>
                    {[10, 25, 50, 100].map(qty => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => addBatchToSelection(filteredAccounts, selectedAccounts, setSelectedAccounts, setLastSelectedAccountId, qty, (accountsPage - 1) * ITEMS_PER_PAGE)}
                        disabled={selectedAccounts.size >= filteredAccounts.length}
                        className="px-2.5 py-1 rounded-md bg-white border border-blue-200 text-blue-700 font-bold hover:bg-blue-100 disabled:opacity-40 transition-colors shadow-2xs cursor-pointer"
                        title={`Sumar ${qty} empresas más a la selección`}
                      >
                        +{qty}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={toggleAllFilteredAccounts}
                      className="px-2.5 py-1 rounded-md bg-[#001c3a] text-white font-bold hover:bg-[#001c3a]/90 transition-colors shadow-2xs cursor-pointer"
                    >
                      {selectedAccounts.size === filteredAccounts.length && filteredAccounts.length > 0
                        ? 'Deseleccionar todas'
                        : `Todas (${filteredAccounts.length})`}
                    </button>
                    {selectedAccounts.size > 0 && (
                      <button
                        type="button"
                        onClick={() => { setSelectedAccounts(new Set()); setLastSelectedAccountId(null); }}
                        className="px-2.5 py-1 rounded-md bg-white border border-slate-300 text-slate-600 font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                </div>
              )}
              <table className={`w-full text-left border-collapse min-w-[600px] ${isBulkSelectionMode ? 'select-none' : ''}`}>
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider font-bold">
                    {isBulkSelectionMode && (
                      <th className="p-5 border-b border-slate-200 w-12 text-center">
                        <input type="checkbox" className="w-4 h-4 rounded text-[#001c3a] focus:ring-[#001c3a] border-slate-300 cursor-pointer"
                          checked={paginatedAccounts.length > 0 && selectedAccounts.size === filteredAccounts.length}
                          onChange={toggleAllFilteredAccounts}
                        />
                      </th>
                    )}
                    <th 
                      className="p-5 border-b border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors"
                      onClick={() => handleSortAccounts('name')}
                    >
                      <div className="flex items-center gap-2">
                        Razón Social / Empresa
                        {accountsFilters.orderBy === 'name' && (
                          <ChevronDown size={14} className={`transform transition-transform ${accountsFilters.orderDir === 'asc' ? 'rotate-180' : ''}`} />
                        )}
                      </div>
                    </th>
                    <th className="p-5 border-b border-slate-200 text-center">Contactos Asociados</th>
                    <th className="p-5 border-b border-slate-200 text-center">Total Actividades</th>
                    <th className="p-5 border-b border-slate-200 text-center">En Planeación</th>
                    <th className="p-5 border-b border-slate-200 text-center">Completadas</th>
                    <th className="p-5 border-b border-slate-200 text-center">Notas</th>
                    <th 
                      className="p-5 border-b border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors"
                      onClick={() => handleSortAccounts('createdAt')}
                    >
                      <div className="flex items-center gap-2">
                        Alta en Sistema
                        {accountsFilters.orderBy === 'createdAt' && (
                          <ChevronDown size={14} className={`transform transition-transform ${accountsFilters.orderDir === 'asc' ? 'rotate-180' : ''}`} />
                        )}
                      </div>
                    </th>
                    <th className="p-5 border-b border-slate-200 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {filteredAccounts.length > 0 ? (
                      paginatedAccounts.map((acc, idx) => {
                        const accActivities = activities.filter(a => a.accountId === acc.id);
                        const plannedCount = accActivities.filter(a => a.status === ActivityStatus.PLANNED && !a.completedAt).length;
                        const completedCount = accActivities.filter(a => a.status === ActivityStatus.COMPLETED || !!a.completedAt).length;
                        
                        return (
                        <tr 
                          key={acc.id}
                          id={`account-row-${acc.id}`}
                          onClick={(e) => isBulkSelectionMode ? toggleAccountSelection(acc.id, e.shiftKey) : null}
                          className={`transition-all duration-300 group ${
                            highlightedAccountId === acc.id
                              ? 'bg-blue-100/70 border-blue-400 ring-2 ring-blue-500 shadow-md'
                              : isBulkSelectionMode 
                                ? 'cursor-pointer hover:bg-slate-100' 
                                : 'hover:bg-slate-50/80'
                          } ${selectedAccounts.has(acc.id) ? 'bg-[#001c3a]/5' : ''}`}
                          onDoubleClick={() => !isBulkSelectionMode && setRecord360({ id: acc.id, type: 'account', accountId: acc.id })}
                        >
                          {isBulkSelectionMode && (
                            <td
                              className="p-5 text-center"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleAccountSelection(acc.id, e.shiftKey);
                              }}
                            >
                              <input type="checkbox" className="w-4 h-4 rounded text-[#001c3a] focus:ring-[#001c3a] border-slate-300 cursor-pointer"
                                checked={selectedAccounts.has(acc.id)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleAccountSelection(acc.id, e.shiftKey);
                                }}
                                onChange={() => {}}
                              />
                            </td>
                          )}
                          <td className="p-5">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                                {(acc.name || '?').charAt(0).toUpperCase()}
                              </div>
                              <div className="flex flex-col">
                                <span className="text-slate-800 font-bold">{acc.name}</span>
                                {acc.filial && (
                                  <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded w-fit mt-0.5">
                                    {acc.filial}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-5 text-center">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">
                              <Users size={12} /> {acc.contacts?.length || 0}
                            </span>
                          </td>
                          <td className="p-5 text-center">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">
                              <LayoutGrid size={12} /> {accActivities.length}
                            </span>
                          </td>
                          <td className="p-5 text-center">
                            {plannedCount > 0 ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-bold border border-amber-200">
                                <Clock size={12} /> {plannedCount}
                              </span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                          <td className="p-5 text-center">
                            {completedCount > 0 ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold border border-emerald-200">
                                <CheckCircle size={12} /> {completedCount}
                              </span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                          <td 
                            className="p-5 text-slate-500 text-sm max-w-[150px] truncate" 
                            title={acc.notes ? `${acc.notes}\n(Clic para ver la nota completa)` : ''}
                          >
                            {acc.notes ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveNoteModal({
                                    title: 'Nota de la Empresa',
                                    entityName: acc.name,
                                    subtitle: acc.cif ? `CIF: ${acc.cif}` : undefined,
                                    notes: acc.notes || '',
                                    onEdit: () => {
                                      setActiveNoteModal(null);
                                      setEditingAccount(acc);
                                      setShowAccountModal(true);
                                    }
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 max-w-full text-slate-700 hover:text-blue-600 transition-colors group/note font-medium text-left cursor-pointer focus:outline-none"
                              >
                                <FileText size={13} className="shrink-0 text-slate-400 group-hover/note:text-blue-500 transition-colors" />
                                <span className="truncate group-hover/note:underline">{acc.notes}</span>
                              </button>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                          <td className="p-5 text-slate-500 text-sm">
                            {new Date(acc.createdAt).toLocaleDateString()}
                          </td>
                          <td className="p-5 text-right">
                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all">
                              <button onClick={() => { setEditingAccount(acc); setShowAccountModal(true); }} className="p-2 text-slate-400 hover:text-secondary bg-white border border-slate-200 rounded-lg hover:shadow active:scale-95">
                                <Edit2 size={16} />
                              </button>
                              <button onClick={() => handleOpenMergeAccounts(acc)} title="Fusionar con otra empresa..." className="p-2 text-slate-400 hover:text-indigo-600 bg-white border border-slate-200 rounded-lg hover:bg-indigo-50 active:scale-95 transition-colors">
                                <GitMerge size={16} />
                              </button>
                              <button onClick={() => setDeletingId({ id: acc.id, type: 'account' })} className="p-2 text-slate-400 hover:text-red-600 bg-white border border-slate-200 rounded-lg hover:bg-red-50 active:scale-95">
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                        );
                      })
                    ) : (
                      <tr><td colSpan={8} className="p-10 text-center text-slate-400 text-sm">No se encontraron empresas.</td></tr>
                    )}
                </tbody>
              </table>
              
              {/* ACCOUNTS PAGINATION UI */}
              {filteredAccounts.length > ITEMS_PER_PAGE && (
                <div className="flex justify-between items-center p-4 border-t border-slate-200 bg-slate-50 sticky bottom-0 z-10 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
                  <button 
                    onClick={() => setAccountsPage(Math.max(1, safeAccountsPage - 1))} 
                    disabled={safeAccountsPage === 1}
                    className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors shadow-sm"
                  >
                    Anterior
                  </button>
                  <span className="text-sm text-slate-500 font-medium">
                    Página {safeAccountsPage} de {totalAccountsPages}
                  </span>
                  <button 
                    onClick={() => setAccountsPage(Math.min(totalAccountsPages, safeAccountsPage + 1))} 
                    disabled={safeAccountsPage === totalAccountsPages}
                    className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors shadow-sm"
                  >
                    Siguiente
                  </button>
                </div>
              )}
              </>
            )}

            {/* DATA TABLE: CONTACTS */}
            {activeTab === 'contacts' && (
              <>
              {isBulkSelectionModeContacts && (
                <div className="px-4 py-2.5 bg-blue-50/80 border-b border-blue-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-blue-900 font-medium">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#001c3a] text-white font-bold">
                      {selectedContacts.size} / {filteredContacts.length}
                    </span>
                    <span>contactos seleccionados</span>
                    <span className="hidden md:inline-block text-blue-700/80 ml-2">
                      💡 <strong>Shift + Clic</strong> entre dos filas para seleccionar todo el rango de golpe
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-500 uppercase mr-1">Selección rápida:</span>
                    <button
                      type="button"
                      onClick={togglePageContacts}
                      className="px-2.5 py-1 rounded-md bg-white border border-blue-200 text-blue-700 font-bold hover:bg-blue-100 transition-colors shadow-2xs cursor-pointer"
                      title="Seleccionar o deseleccionar los contactos de esta página"
                    >
                      Página actual ({paginatedContacts.length})
                    </button>
                    {[10, 25, 50, 100].map(qty => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => addBatchToSelection(filteredContacts, selectedContacts, setSelectedContacts, setLastSelectedContactId, qty, (contactsPage - 1) * ITEMS_PER_PAGE)}
                        disabled={selectedContacts.size >= filteredContacts.length}
                        className="px-2.5 py-1 rounded-md bg-white border border-blue-200 text-blue-700 font-bold hover:bg-blue-100 disabled:opacity-40 transition-colors shadow-2xs cursor-pointer"
                        title={`Sumar ${qty} contactos más a la selección`}
                      >
                        +{qty}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={toggleAllFilteredContacts}
                      className="px-2.5 py-1 rounded-md bg-[#001c3a] text-white font-bold hover:bg-[#001c3a]/90 transition-colors shadow-2xs cursor-pointer"
                    >
                      {selectedContacts.size === filteredContacts.length && filteredContacts.length > 0
                        ? 'Deseleccionar todos'
                        : `Todos (${filteredContacts.length})`}
                    </button>
                    {selectedContacts.size > 0 && (
                      <button
                        type="button"
                        onClick={() => { setSelectedContacts(new Set()); setLastSelectedContactId(null); }}
                        className="px-2.5 py-1 rounded-md bg-white border border-slate-300 text-slate-600 font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                </div>
              )}
              <table className={`w-full text-left border-collapse ${isBulkSelectionModeContacts ? 'select-none' : ''}`}>
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider font-bold">
                    <th className="w-10 px-3 py-3.5 border-b border-slate-200 text-center">
                      <span className="sr-only">Desplegar</span>
                    </th>
                    {isBulkSelectionModeContacts && (
                      <th className="w-10 px-2 py-3.5 border-b border-slate-200 text-center">
                        <input type="checkbox" className="w-4 h-4 rounded text-[#001c3a] focus:ring-[#001c3a] border-slate-300 cursor-pointer"
                          checked={paginatedContacts.length > 0 && selectedContacts.size === filteredContacts.length}
                          onChange={toggleAllFilteredContacts}
                        />
                      </th>
                    )}
                    <th 
                      className="px-3.5 py-3.5 border-b border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors"
                      onClick={() => handleSortContacts('name')}
                    >
                      <div className="flex items-center gap-2">
                        Contacto
                        {contactsFilters.orderBy === 'name' && (
                          <ChevronDown size={14} className={`transform transition-transform ${contactsFilters.orderDir === 'asc' ? 'rotate-180' : ''}`} />
                        )}
                      </div>
                    </th>
                    <th className="px-3.5 py-3.5 border-b border-slate-200">Email</th>
                    <th className="px-3 py-3.5 border-b border-slate-200 hidden sm:table-cell">Cargo</th>
                    <th className="px-3 py-3.5 border-b border-slate-200">Teléfono</th>
                    <th className="px-3.5 py-3.5 border-b border-slate-200">Empresa</th>
                    <th className="px-2 py-3.5 border-b border-slate-200 text-center">Actividades</th>
                    <th className="px-3 py-3.5 border-b border-slate-200">Notas</th>
                    <th className="px-3.5 py-3.5 border-b border-slate-200 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {filteredContacts.length > 0 ? (
                      paginatedContacts.map((contact) => {
                        const contactDealIds = new Set(deals.filter(d => d.contactId === contact.id).map(d => d.id));
                        const contactActivities = activities.filter(a => 
                          a.contactId === contact.id || 
                          (a.dealId && contactDealIds.has(a.dealId))
                        );
                        const isExpanded = expandedContactId === contact.id;
                        return (
                          <React.Fragment key={contact.id}>
                            <tr 
                              id={`contact-row-${contact.id}`}
                              onClick={(e) => {
                                if (isBulkSelectionModeContacts) {
                                  toggleContactSelection(contact.id, e.shiftKey);
                                } else {
                                  setExpandedContactId(prev => prev === contact.id ? null : contact.id);
                                }
                              }}
                              className={`transition-all duration-300 group cursor-pointer ${
                                highlightedContactId === contact.id
                                  ? 'bg-blue-100/70 border-blue-400 ring-2 ring-blue-500 shadow-md'
                                  : isExpanded 
                                    ? 'bg-blue-50/50 hover:bg-blue-50/80 border-b-transparent' 
                                    : isBulkSelectionModeContacts 
                                      ? 'hover:bg-slate-100' 
                                      : 'hover:bg-slate-50/80'
                              } ${selectedContacts.has(contact.id) ? 'bg-[#001c3a]/5' : ''}`}
                              onDoubleClick={() => !isBulkSelectionModeContacts && setRecord360({ id: contact.id, type: 'contact', accountId: contact.accountId })}
                            >
                              {/* Chevron Col */}
                              <td className="w-10 px-3 py-3 text-center" onClick={(e) => {
                                if (!isBulkSelectionModeContacts) {
                                  e.stopPropagation();
                                  setExpandedContactId(prev => prev === contact.id ? null : contact.id);
                                }
                              }}>
                                <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                                  isExpanded ? 'bg-[#001c3a] text-white shadow-sm' : 'text-slate-400 group-hover:text-slate-600 group-hover:bg-slate-100'
                                }`}>
                                  <ChevronRight size={15} className={`transform transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} />
                                </div>
                              </td>

                              {/* Bulk Selection Checkbox */}
                              {isBulkSelectionModeContacts && (
                                <td
                                  className="w-10 px-2 py-3 text-center"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleContactSelection(contact.id, e.shiftKey);
                                  }}
                                >
                                  <input type="checkbox" className="w-4 h-4 rounded text-[#001c3a] focus:ring-[#001c3a] border-slate-300 cursor-pointer"
                                    checked={selectedContacts.has(contact.id)}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleContactSelection(contact.id, e.shiftKey);
                                    }}
                                    onChange={() => {}}
                                  />
                                </td>
                              )}

                              {/* Contacto Avatar + Name */}
                              <td className="px-3.5 py-3">
                                {(() => {
                                  const statusInfo = getContactCommercialStatus(contact, deals, activities);
                                  return (
                                    <div className="flex items-center gap-2.5">
                                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                                        statusInfo.status === 'CLIENT'
                                          ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300'
                                          : statusInfo.status === 'DO_NOT_CALL'
                                          ? 'bg-red-100 text-red-700 ring-1 ring-red-200'
                                          : 'bg-slate-200 text-slate-700'
                                      }`}>
                                        {(contact.name || '?').charAt(0).toUpperCase()}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-slate-900 font-bold text-sm truncate flex items-center gap-1.5 flex-wrap">
                                          <span className="truncate">{contact.name || 'Sin Nombre'}</span>
                                          {statusInfo.status === 'CLIENT' ? (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleSetContactTag(contact, 'PROSPECT');
                                              }}
                                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300 transition-colors cursor-pointer"
                                              title={`${statusInfo.label} (Clic para cambiar a Prospecto)`}
                                            >
                                              <Star size={10} className="fill-emerald-600 text-emerald-600" />
                                              <span>Ya es Cliente</span>
                                            </button>
                                          ) : statusInfo.status === 'DO_NOT_CALL' ? (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleSetContactTag(contact, 'PROSPECT');
                                              }}
                                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-red-100 hover:bg-red-200 text-red-800 border border-red-300 transition-colors cursor-pointer"
                                              title={`${statusInfo.label} (Clic para cambiar a Prospecto)`}
                                            >
                                              <Ban size={10} className="text-red-600" />
                                              <span>No llamar</span>
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleSetContactTag(contact, 'CLIENT');
                                              }}
                                              className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 hover:bg-emerald-100 text-slate-500 hover:text-emerald-800 border border-slate-200 hover:border-emerald-300 transition-all cursor-pointer"
                                              title="Marcar este contacto como Ya es Cliente con 1 clic"
                                            >
                                              <Star size={10} />
                                              <span>Marcar Cliente</span>
                                            </button>
                                          )}
                                          {isExpanded && (
                                            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.2 rounded bg-blue-100 text-blue-800">
                                              Abierto
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-xs text-slate-400 sm:hidden truncate">{contact.position || contact.account?.name || '-'}</div>
                                      </div>
                                    </div>
                                  );
                                })()}
                              </td>

                              {/* Email */}
                              <td className="px-3.5 py-3 text-slate-600 text-sm">
                                {contact.email ? (
                                  <a 
                                    href={`mailto:${contact.email}`} 
                                    onClick={(e) => e.stopPropagation()} 
                                    className="inline-flex items-center gap-1.5 hover:text-blue-600 transition-colors truncate max-w-[190px]"
                                    title={contact.email}
                                  >
                                    <Mail size={13} className="text-slate-400 shrink-0"/> 
                                    <span className="truncate">{contact.email}</span>
                                  </a>
                                ) : (
                                  <span className="text-slate-300">-</span>
                                )}
                              </td>

                              {/* Cargo */}
                              <td className="px-3 py-3 text-slate-500 text-sm hidden sm:table-cell max-w-[130px] truncate" title={contact.position || ''}>
                                {contact.position || '-'}
                              </td>

                              {/* Teléfono */}
                              <td className="px-3 py-3 text-slate-600 text-sm whitespace-nowrap">
                                {contact.phone ? (
                                  <a 
                                    href={`tel:${contact.phone}`} 
                                    onClick={(e) => e.stopPropagation()} 
                                    className="inline-flex items-center gap-1.5 hover:text-blue-600 transition-colors"
                                  >
                                    <Phone size={13} className="text-slate-400 shrink-0"/> {contact.phone}
                                  </a>
                                ) : (
                                  <span className="text-slate-300">-</span>
                                )}
                              </td>

                              {/* Empresa */}
                              <td className="px-3.5 py-3 max-w-[180px]">
                                <div className="flex flex-col gap-0.5">
                                  <div className="flex items-center gap-1.5 text-sm font-medium text-[#001c3a] truncate" title={contact.account?.name || 'Desconocida'}>
                                    <Briefcase size={13} className="text-slate-400 shrink-0" />
                                    <span className="truncate">{contact.account?.name || 'Desconocida'}</span>
                                  </div>
                                  {contact.accountId && clientAccountIds.has(contact.accountId) && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 w-fit" title="Esta empresa ya es cliente de Coatline (aunque este contacto puede ser un prospecto nuevo)">
                                      🏢 Empresa Cliente
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Actividades */}
                              <td className="px-2 py-3 text-center">
                                <span className={`inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full text-xs font-bold border ${
                                  contactActivities.length > 0 
                                    ? 'bg-blue-50 text-blue-700 border-blue-200' 
                                    : 'bg-slate-50 text-slate-400 border-slate-200'
                                }`}>
                                  {contactActivities.length}
                                </span>
                              </td>

                              {/* Notas */}
                              {(() => {
                                const { cleanNotes } = parseContactTagAndNotes(contact.notes);
                                return (
                                  <td 
                                    className="px-3 py-3 text-slate-500 text-sm max-w-[140px] truncate" 
                                    title={cleanNotes ? `${cleanNotes}\n(Clic para ver la nota completa)` : ''}
                                  >
                                    {cleanNotes ? (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setActiveNoteModal({
                                            title: 'Nota del Contacto',
                                            entityName: contact.name || 'Contacto',
                                            subtitle: contact.account?.name ? `Empresa: ${contact.account.name}` : undefined,
                                            notes: cleanNotes,
                                            onEdit: () => {
                                              setActiveNoteModal(null);
                                              setEditingContact(contact);
                                              setShowContactModal(true);
                                            }
                                          });
                                        }}
                                        className="inline-flex items-center gap-1 max-w-full text-slate-700 hover:text-blue-600 transition-colors group/note font-medium text-left cursor-pointer focus:outline-none"
                                      >
                                        <FileText size={13} className="shrink-0 text-slate-400 group-hover/note:text-blue-500 transition-colors" />
                                        <span className="truncate group-hover/note:underline">{cleanNotes}</span>
                                      </button>
                                    ) : (
                                      <span className="text-slate-300">-</span>
                                    )}
                                  </td>
                                );
                              })()}

                              {/* Acciones */}
                              <td className="px-3.5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-end gap-1.5 opacity-80 group-hover:opacity-100 transition-all">
                                  <button 
                                    onClick={() => { setEditingContact(contact); setShowContactModal(true); }} 
                                    className="p-1.5 text-slate-400 hover:text-secondary bg-white border border-slate-200 rounded-lg hover:shadow-sm active:scale-95 transition-all"
                                    title="Editar contacto"
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                  <button 
                                    onClick={() => handleOpenMergeContacts(contact)} 
                                    className="p-1.5 text-slate-400 hover:text-indigo-600 bg-white border border-slate-200 rounded-lg hover:bg-indigo-50 hover:border-indigo-200 active:scale-95 transition-all"
                                    title="Fusionar con otro contacto..."
                                  >
                                    <GitMerge size={14} />
                                  </button>
                                  <button 
                                    onClick={() => setDeletingId({ id: contact.id, type: 'contact' })} 
                                    className="p-1.5 text-slate-400 hover:text-red-600 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:border-red-200 active:scale-95 transition-all"
                                    title="Eliminar contacto"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {/* DESGLOSE DEL CONTACTO AL HACER CLIC */}
                            {isExpanded && (
                              <tr className="bg-slate-50/90 border-b border-slate-200">
                                <td colSpan={isBulkSelectionModeContacts ? 10 : 9} className="p-0">
                                  <div className="p-4 sm:p-5 border-l-4 border-l-[#001c3a] bg-gradient-to-r from-slate-50 via-white to-slate-50/70 space-y-4 shadow-inner">
                                    
                                    {/* Cabecera del desglose */}
                                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                                      <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-[#001c3a] text-white flex items-center justify-center font-bold text-sm shadow">
                                          {(contact.name || '?').charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <h4 className="font-bold text-slate-900 text-base">{contact.name || 'Sin Nombre'}</h4>
                                            {contact.position && (
                                              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                                {contact.position}
                                              </span>
                                            )}
                                          </div>
                                          <p className="text-xs text-slate-500">
                                            Empresa: <strong className="text-slate-700">{contact.account?.name || 'No asociada'}</strong>
                                            {contact.account?.sector && ` • Sector: ${contact.account.sector}`}
                                          </p>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2">
                                        {(() => {
                                          const st = getContactCommercialStatus(contact, deals, activities);
                                          return (
                                            <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 gap-1 mr-1">
                                              <button
                                                type="button"
                                                onClick={() => handleSetContactTag(contact, 'PROSPECT')}
                                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                  st.status === 'PROSPECT'
                                                    ? 'bg-white text-sky-800 shadow-xs border border-sky-200'
                                                    : 'text-slate-500 hover:text-slate-800'
                                                }`}
                                              >
                                                🔵 Prospecto
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => handleSetContactTag(contact, 'CLIENT')}
                                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                                                  st.status === 'CLIENT'
                                                    ? 'bg-emerald-600 text-white shadow-xs'
                                                    : 'text-slate-500 hover:text-emerald-700'
                                                }`}
                                              >
                                                <Star size={11} className={st.status === 'CLIENT' ? 'fill-white text-white' : ''} />
                                                <span>Ya es Cliente</span>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => handleSetContactTag(contact, 'DO_NOT_CALL')}
                                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                                                  st.status === 'DO_NOT_CALL'
                                                    ? 'bg-red-600 text-white shadow-xs'
                                                    : 'text-slate-500 hover:text-red-700'
                                                }`}
                                              >
                                                <Ban size={11} />
                                                <span>No llamar</span>
                                              </button>
                                            </div>
                                          );
                                        })()}
                                        <button
                                          type="button"
                                          onClick={() => setRecord360({ id: contact.id, type: 'contact', accountId: contact.accountId })}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:border-slate-400 text-slate-700 rounded-lg text-xs font-semibold shadow-sm hover:bg-slate-50 transition-all active:scale-95"
                                        >
                                          <ExternalLink size={13} /> Ficha 360°
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingActivity({
                                              subject: '',
                                              activityType: ActivityType.CALL,
                                              accountId: contact.accountId,
                                              contactId: contact.id,
                                              userId: user?.id || ''
                                            });
                                            setShowActivityModal(true);
                                          }}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#001c3a] hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-sm transition-all active:scale-95"
                                        >
                                          <Plus size={13} /> Nueva Actividad
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => { setEditingContact(contact); setShowContactModal(true); }}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:border-slate-400 text-slate-700 rounded-lg text-xs font-semibold shadow-sm hover:bg-slate-50 transition-all active:scale-95"
                                        >
                                          <Edit2 size={13} /> Editar Contacto
                                        </button>
                                      </div>
                                    </div>

                                    {/* Grid de 3 Columnas con Desglose Detallado */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                      
                                      {/* Columna 1: Información de Contacto y Empresa */}
                                      <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm space-y-3">
                                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                            <User size={13} className="text-slate-500" /> Información de Contacto
                                          </span>
                                        </div>
                                        <div className="space-y-2.5 text-xs">
                                          <div>
                                            <span className="text-slate-400 block font-medium">Email Directo:</span>
                                            {contact.email ? (
                                              <a href={`mailto:${contact.email}`} className="text-blue-600 hover:underline font-semibold flex items-center gap-1.5 mt-0.5 break-all">
                                                <Mail size={12} className="shrink-0" /> {contact.email}
                                              </a>
                                            ) : (
                                              <span className="text-slate-400 italic">No especificado</span>
                                            )}
                                          </div>
                                          <div>
                                            <span className="text-slate-400 block font-medium">Teléfono / Celular:</span>
                                            {contact.phone ? (
                                              <a href={`tel:${contact.phone}`} className="text-slate-800 hover:text-blue-600 font-semibold flex items-center gap-1.5 mt-0.5">
                                                <Phone size={12} className="shrink-0 text-slate-400" /> {contact.phone}
                                              </a>
                                            ) : (
                                              <span className="text-slate-400 italic">No especificado</span>
                                            )}
                                          </div>
                                          <div>
                                            <span className="text-slate-400 block font-medium">Empresa Vinculada:</span>
                                            <span className="text-slate-800 font-semibold flex items-center gap-1.5 mt-0.5">
                                              <Building2 size={12} className="shrink-0 text-slate-400" /> {contact.account?.name || 'Sin empresa'}
                                            </span>
                                            {contact.account?.cif && (
                                              <span className="text-slate-400 block text-[11px] mt-0.5">CIF: {contact.account.cif}</span>
                                            )}
                                          </div>
                                          {contact.account?.city && (
                                            <div>
                                              <span className="text-slate-400 block font-medium">Ciudad:</span>
                                              <span className="text-slate-700">{contact.account.city}</span>
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      {/* Columna 2: Notas y Observaciones */}
                                      {(() => {
                                        const { cleanNotes } = parseContactTagAndNotes(contact.notes);
                                        return (
                                          <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm flex flex-col justify-between">
                                            <div>
                                              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                                  <FileText size={13} className="text-slate-500" /> Notas y Observaciones
                                                </span>
                                                {cleanNotes && (
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      navigator.clipboard.writeText(cleanNotes);
                                                      toast.success('Nota copiada al portapapeles');
                                                    }}
                                                    className="text-[11px] text-slate-400 hover:text-slate-700 flex items-center gap-1"
                                                    title="Copiar nota"
                                                  >
                                                    <Copy size={11} /> Copiar
                                                  </button>
                                                )}
                                              </div>
                                              <div className="mt-3">
                                                {cleanNotes ? (
                                                  <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto pr-1 custom-scrollbar">
                                                    {cleanNotes}
                                                  </p>
                                                ) : (
                                                  <div className="py-6 text-center">
                                                    <p className="text-xs italic text-slate-400">Sin notas registradas para este contacto.</p>
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                            <div className="pt-3 border-t border-slate-100 mt-2 flex justify-end">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setActiveNoteModal({
                                                    title: 'Nota del Contacto',
                                                    entityName: contact.name || 'Contacto',
                                                    subtitle: contact.account?.name ? `Empresa: ${contact.account.name}` : undefined,
                                                    notes: cleanNotes,
                                                    onEdit: () => {
                                                      setActiveNoteModal(null);
                                                      setEditingContact(contact);
                                                      setShowContactModal(true);
                                                    }
                                                  });
                                                }}
                                                className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1"
                                              >
                                                {cleanNotes ? 'Ver en ventana completa →' : '+ Añadir nota'}
                                              </button>
                                            </div>
                                          </div>
                                        );
                                      })()}

                                      {/* Columna 3: Actividades Asociadas */}
                                      <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm flex flex-col justify-between">
                                        <div>
                                          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                              <Clock size={13} className="text-slate-500" /> Actividades ({contactActivities.length})
                                            </span>
                                            <span className="text-[11px] text-slate-400">
                                              {contactActivities.filter(a => a.status === ActivityStatus.COMPLETED || !!a.completedAt).length} completadas
                                            </span>
                                          </div>
                                          <div className="mt-2.5 space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                                            {contactActivities.length > 0 ? (
                                              contactActivities.map((act) => {
                                                const isCompleted = act.status === ActivityStatus.COMPLETED || !!act.completedAt;
                                                return (
                                                  <div key={act.id} className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between text-xs gap-2 hover:bg-slate-100/60 transition-colors">
                                                    <div className="min-w-0 flex-1">
                                                      <div className="font-semibold text-slate-800 truncate">{act.subject || 'Sin asunto'}</div>
                                                      <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                                                        <span>{act.activityType}</span>
                                                        <span>•</span>
                                                        <span>{act.plannedDate ? new Date(act.plannedDate).toLocaleDateString('es-ES') : 'Sin fecha'}</span>
                                                      </div>
                                                    </div>
                                                    <span className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-bold ${
                                                      isCompleted 
                                                        ? 'bg-emerald-100 text-emerald-800' 
                                                        : 'bg-amber-100 text-amber-800'
                                                    }`}>
                                                      {isCompleted ? 'Hecha' : 'Pendiente'}
                                                    </span>
                                                  </div>
                                                );
                                              })
                                            ) : (
                                              <div className="py-6 text-center">
                                                <p className="text-xs italic text-slate-400">No hay actividades vinculadas a este contacto.</p>
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                        <div className="pt-3 border-t border-slate-100 mt-2 flex justify-between items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setRecord360({ id: contact.id, type: 'contact', accountId: contact.accountId })}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#001c3a] hover:text-blue-700 bg-slate-100 hover:bg-blue-50 rounded-lg transition-all cursor-pointer border border-slate-200/60"
                                            title="Ver historial completo en Visión 360°"
                                          >
                                            <Eye size={12} className="text-slate-500" />
                                            <span>Ficha 360° ({contactActivities.length})</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingActivity({
                                                subject: '',
                                                activityType: ActivityType.CALL,
                                                accountId: contact.accountId,
                                                contactId: contact.id,
                                                userId: user?.id || ''
                                              });
                                              setShowActivityModal(true);
                                            }}
                                            className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 ml-auto"
                                          >
                                            + Programar actividad
                                          </button>
                                        </div>
                                      </div>

                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    ) : (
                      <tr><td colSpan={isBulkSelectionModeContacts ? 10 : 9} className="p-10 text-center text-slate-400 text-sm">No se encontraron contactos.</td></tr>
                    )}
                </tbody>
              </table>
              
              {/* CONTACTS PAGINATION UI */}
              {filteredContacts.length > ITEMS_PER_PAGE && (
                <div className="flex justify-between items-center p-4 border-t border-slate-200 bg-slate-50 sticky bottom-0 z-10 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
                  <button 
                    onClick={() => setContactsPage(Math.max(1, safeContactsPage - 1))} 
                    disabled={safeContactsPage === 1}
                    className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors shadow-sm"
                  >
                    Anterior
                  </button>
                  <span className="text-sm text-slate-500 font-medium">
                    Página {safeContactsPage} de {totalContactsPages}
                  </span>
                  <button 
                    onClick={() => setContactsPage(Math.min(totalContactsPages, safeContactsPage + 1))} 
                    disabled={safeContactsPage === totalContactsPages}
                    className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors shadow-sm"
                  >
                    Siguiente
                  </button>
                </div>
              )}
              </>
            )}
          </div>
        )}
        </motion.div>
      )}

      {/* --- MODAL: NOTA COMPLETA --- */}
      <AnimatePresence>
        {activeNoteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setActiveNoteModal(null)} 
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" 
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 10 }} 
              transition={{ duration: 0.2 }}
              className="bg-white rounded-2xl shadow-2xl p-6 md:p-7 w-full max-w-lg relative z-10 border border-slate-200 flex flex-col max-h-[90vh]"
            >
              {/* Header */}
              <div className="flex items-start justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shrink-0">
                    <FileText size={20} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-blue-600 uppercase tracking-wider block">
                      {activeNoteModal.title}
                    </span>
                    <h3 className="text-lg font-bold text-slate-800 leading-snug">
                      {activeNoteModal.entityName}
                    </h3>
                    {activeNoteModal.subtitle && (
                      <span className="text-xs text-slate-400 font-medium">
                        {activeNoteModal.subtitle}
                      </span>
                    )}
                  </div>
                </div>
                <button 
                  onClick={() => setActiveNoteModal(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="py-4 flex-1 overflow-hidden flex flex-col">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Detalle de la nota</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(activeNoteModal.notes);
                      setCopiedNote(true);
                      toast.success('Nota copiada al portapapeles');
                      setTimeout(() => setCopiedNote(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 hover:text-[#001c3a] bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    {copiedNote ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    {copiedNote ? 'Copiado' : 'Copiar texto'}
                  </button>
                </div>
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 overflow-y-auto custom-scrollbar flex-1 max-h-[50vh]">
                  <p className="whitespace-pre-wrap break-words text-sm text-slate-700 leading-relaxed font-normal select-text">
                    {activeNoteModal.notes}
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                {activeNoteModal.onEdit && (
                  <button
                    type="button"
                    onClick={activeNoteModal.onEdit}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all shadow-sm active:scale-95 cursor-pointer"
                  >
                    <Edit2 size={15} />
                    Editar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveNoteModal(null)}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#001c3a] hover:bg-blue-900 rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- MODAL: GESTIÓN DE SECTORES --- */}
      <ManageSectorsModal
        isOpen={showManageSectorsModal}
        onClose={() => setShowManageSectorsModal(false)}
        sectors={sectorsList}
        onSectorsUpdated={(newSectors) => {
          setSectorsList(newSectors);
          fetchData();
        }}
      />

      {/* --- MODAL: EMPRESA --- */}
      <AnimatePresence>
        {showAccountModal && editingAccount && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAccountModal(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-2xl shadow-2xl p-6 md:p-8 w-full max-w-md relative z-10 border border-slate-200">
              <h2 className="text-xl font-display font-bold text-slate-800 mb-6 flex items-center gap-2">
                <Building2 className="text-[#001c3a]" />
                {editingAccount.id ? 'Editar Empresa' : 'Nueva Empresa'}
              </h2>
              <form onSubmit={handleSaveAccount} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Razón Social o Nombre <span className="text-red-500">*</span></label>
                  <input
                    required
                    type="text"
                    value={editingAccount.name || ''}
                    onChange={(e) => setEditingAccount({...editingAccount, name: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    placeholder="Ej. Coastline S.L."
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">CIF / Documento</label>
                    <input
                      type="text"
                      value={editingAccount.cif || ''}
                      onChange={(e) => setEditingAccount({...editingAccount, cif: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                      placeholder="Ej. B12345678"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Sector</label>
                    <SectorAutocomplete
                      value={editingAccount.sector || ''}
                      onChange={(val) => setEditingAccount({...editingAccount, sector: val})}
                      existingSectors={existingSectors}
                      className="px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                      placeholder="Ej. Constructoras"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Email General</label>
                    <input
                      type="email"
                      value={editingAccount.email || ''}
                      onChange={(e) => setEditingAccount({...editingAccount, email: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Teléfono</label>
                    <input
                      type="tel"
                      value={editingAccount.phone || ''}
                      onChange={(e) => setEditingAccount({...editingAccount, phone: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Ciudad</label>
                  <input
                    type="text"
                    value={editingAccount.city || ''}
                    onChange={(e) => setEditingAccount({...editingAccount, city: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Filial (Grupo Empresarial)</label>
                    <input
                      type="text"
                      value={editingAccount.filial || ''}
                      onChange={(e) => setEditingAccount({...editingAccount, filial: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                      placeholder="Ej. Grupo EULEN"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Notas</label>
                    <textarea
                      value={editingAccount.notes || ''}
                      onChange={(e) => setEditingAccount({...editingAccount, notes: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50 min-h-[80px] resize-y"
                      placeholder="Notas adicionales sobre la empresa..."
                    />
                  </div>
                <div className="flex justify-end gap-3 pt-4">
                  <button type="button" onClick={() => setShowAccountModal(false)} className="px-4 py-2.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-sm transition-all active:scale-95">Cancelar</button>
                  <button type="submit" disabled={isSubmitting} className="px-6 py-2.5 bg-secondary text-white hover:bg-secondary-container rounded-xl font-bold text-sm disabled:opacity-50 flex items-center gap-2 transition-all active:scale-95 shadow-md hover:shadow-lg">
                    {isSubmitting && <RefreshCw size={14} className="animate-spin" />}
                    Guardar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- MODAL: CONTACTO --- */}
      <AnimatePresence>
        {showContactModal && editingContact && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowContactModal(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-2xl shadow-2xl p-6 md:p-8 w-full max-w-md relative z-10 border border-slate-200">
              <h2 className="text-xl font-display font-bold text-slate-800 mb-6 flex items-center gap-2">
                <Users className="text-secondary" />
                {editingContact.id ? 'Editar Contacto' : 'Nuevo Contacto'}
              </h2>
              <form onSubmit={handleSaveContact} className="space-y-4">
                
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Empresa Asociada</label>
                  <SearchableAccountSelect
                    accounts={accounts}
                    value={editingContact.accountId || ''}
                    onChange={(id) => setEditingContact({...editingContact, accountId: id})}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Nombre Completo</label>
                  <input
                    required
                    type="text"
                    value={editingContact.name || ''}
                    onChange={(e) => setEditingContact({...editingContact, name: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Cargo</label>
                  <input
                    type="text"
                    value={editingContact.position || ''}
                    onChange={(e) => setEditingContact({...editingContact, position: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Email (Opcional)</label>
                  <input
                    type="email"
                    value={editingContact.email || ''}
                    onChange={(e) => setEditingContact({...editingContact, email: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Teléfono (Opcional)</label>
                  <input
                    type="tel"
                    value={editingContact.phone || ''}
                    onChange={(e) => setEditingContact({...editingContact, phone: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Estatus Comercial del Contacto</label>
                  {(() => {
                    const currentParsed = parseContactTagAndNotes(editingContact.notes);
                    const currentTag: ContactCommercialTag = currentParsed.explicitTag || 'PROSPECT';
                    return (
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingContact({
                            ...editingContact,
                            notes: buildContactNotesWithTag(currentParsed.cleanNotes, null)
                          })}
                          className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                            currentTag === 'PROSPECT'
                              ? 'bg-sky-50 border-sky-400 text-sky-900 ring-2 ring-sky-500/15'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <span>🔵 Prospecto</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingContact({
                            ...editingContact,
                            notes: buildContactNotesWithTag(currentParsed.cleanNotes, 'CLIENT')
                          })}
                          className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                            currentTag === 'CLIENT'
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/15'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <Star size={12} className={currentTag === 'CLIENT' ? 'fill-emerald-600 text-emerald-600' : ''} />
                          <span>Ya es Cliente</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingContact({
                            ...editingContact,
                            notes: buildContactNotesWithTag(currentParsed.cleanNotes, 'DO_NOT_CALL')
                          })}
                          className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                            currentTag === 'DO_NOT_CALL'
                              ? 'bg-red-50 border-red-400 text-red-900 ring-2 ring-red-500/15'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <Ban size={12} className={currentTag === 'DO_NOT_CALL' ? 'text-red-600' : ''} />
                          <span>No llamar</span>
                        </button>
                      </div>
                    );
                  })()}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Notas</label>
                  <textarea
                    value={parseContactTagAndNotes(editingContact.notes).cleanNotes}
                    onChange={(e) => {
                      const currentTag = parseContactTagAndNotes(editingContact.notes).explicitTag;
                      setEditingContact({
                        ...editingContact,
                        notes: buildContactNotesWithTag(e.target.value, currentTag)
                      });
                    }}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50 min-h-[80px] resize-y"
                    placeholder="Notas adicionales sobre el contacto..."
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button type="button" onClick={() => setShowContactModal(false)} className="px-4 py-2.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-sm transition-all active:scale-95">Cancelar</button>
                  <button type="submit" disabled={isSubmitting} className="px-6 py-2.5 bg-secondary text-white hover:bg-secondary-container rounded-xl font-bold text-sm disabled:opacity-50 flex items-center gap-2 transition-all active:scale-95 shadow-md hover:shadow-lg">
                    {isSubmitting && <RefreshCw size={14} className="animate-spin" />}
                    Guardar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- MODAL: ACTIVIDAD --- */}
      <AnimatePresence>
        {showActivityModal && editingActivity && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowActivityModal(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-2xl shadow-2xl p-6 md:p-8 w-full max-w-lg relative z-10 border border-slate-200 max-h-[90vh] overflow-y-auto">
              <h2 className="text-xl font-display font-bold text-slate-800 mb-6 flex items-center gap-2">
                <Calendar className="text-[#001c3a]" />
                {editingActivity.id ? 'Editar Actividad' : 'Nueva Actividad'}
              </h2>
              <form onSubmit={handleSaveActivity} className="space-y-4">
                
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Asunto</label>
                  <input
                    required
                    type="text"
                    value={editingActivity.subject || ''}
                    onChange={(e) => setEditingActivity({...editingActivity, subject: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    placeholder="Ej. Llamada de seguimiento"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Tipo de Actividad</label>
                    <select
                      required
                      value={editingActivity.activityType || ''}
                      onChange={(e) => setEditingActivity({...editingActivity, activityType: e.target.value as ActivityType})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    >
                      <option value={ActivityType.CALL}>Llamada</option>
                      <option value={ActivityType.REUNION_COMERCIAL}>Reunión Comercial</option>
                      <option value={ActivityType.REUNION_SEGUIMIENTO}>Reunión Seguimiento</option>
                      <option value={ActivityType.COTIZACION}>Cotización</option>
                      <option value={ActivityType.SEGUIMIENTO}>Seguimiento</option>
                      <option value={ActivityType.EMAIL}>Email</option>
                      <option value={ActivityType.TASK}>Tarea Genérica</option>
                    </select>
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Empresa</label>
                    <SearchableAccountSelect
                      accounts={accounts}
                      value={editingActivity.accountId || ''}
                      onChange={(id) => setEditingActivity({...editingActivity, accountId: id, contactId: ''})}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Contacto (Opcional)</label>
                    <select
                      value={editingActivity.contactId || ''}
                      onChange={(e) => setEditingActivity({...editingActivity, contactId: e.target.value})}
                      disabled={!editingActivity.accountId}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50 disabled:opacity-50"
                    >
                      <option value="">Sin contacto</option>
                      {contacts.filter(c => c.accountId === editingActivity.accountId).map(contact => (
                        <option key={contact.id} value={contact.id}>{contact.name || contact.email}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Negocio (Opcional)</label>
                    <select
                      value={editingActivity.dealId || ''}
                      onChange={(e) => setEditingActivity({...editingActivity, dealId: e.target.value})}
                      disabled={!editingActivity.accountId}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50 disabled:opacity-50"
                    >
                      <option value="">Sin negocio asociado</option>
                      {deals.filter(d => d.accountId === editingActivity.accountId).map(deal => (
                        <option key={deal.id} value={deal.id}>{deal.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Responsable</label>
                    <select
                      value={editingActivity.userId || ''}
                      onChange={(e) => setEditingActivity({...editingActivity, userId: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/20 focus:bg-white transition-all duration-200"
                    >
                      <option value={user?.id}>{user?.name} (Tú)</option>
                      {crmUsers.filter(u => {
                        if (u.id === user?.id) return false;
                        const depto = (u as any).department?.name?.toUpperCase() || '';
                        return depto === 'OPERACIONES' || depto === 'VENTAS' || depto === 'COMERCIAL';
                      }).map(user => (
                        <option key={user.id} value={user.id}>{(user as any).display_name || user.name || user.email}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Notas (Opcional)</label>
                  <textarea
                    rows={3}
                    value={editingActivity.notes || ''}
                    onChange={(e) => setEditingActivity({...editingActivity, notes: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50 custom-scrollbar"
                    placeholder="Añade notas sobre la actividad..."
                  ></textarea>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Resultado (Opcional)</label>
                    <select
                      value={editingActivity.result || ''}
                      onChange={(e) => setEditingActivity({...editingActivity, result: e.target.value as ActivityResult || null})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    >
                      <option value="">Sin resultado</option>
                      {ACTIVITY_RESULT_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Fecha Planeada</label>
                    <input
                      type="date"
                      value={editingActivity.plannedDate ? editingActivity.plannedDate.split('T')[0] : ''}
                      onChange={(e) => setEditingActivity({...editingActivity, plannedDate: e.target.value ? new Date(e.target.value).toISOString() : null})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Fecha de Completado</label>
                    <input
                      type="date"
                      value={editingActivity.completedAt ? editingActivity.completedAt.split('T')[0] : ''}
                      onChange={(e) => setEditingActivity({...editingActivity, completedAt: e.target.value ? new Date(e.target.value).toISOString() : null})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button type="button" onClick={() => setShowActivityModal(false)} className="px-4 py-2.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-sm transition-all active:scale-95">Cancelar</button>
                  <button type="submit" disabled={isSubmitting} className="px-6 py-2.5 bg-secondary text-white hover:bg-secondary-container rounded-xl font-bold text-sm disabled:opacity-50 flex items-center gap-2 transition-all active:scale-95 shadow-md hover:shadow-lg">
                    {isSubmitting && <RefreshCw size={14} className="animate-spin" />}
                    Guardar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- MODAL: DEAL (NEGOCIO) --- */}
      <AnimatePresence>
        {showDealModal && editingDeal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { setShowDealModal(false); setCreatingDealForActivityId(null); }} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-2xl shadow-2xl p-6 md:p-8 w-full max-w-lg relative z-10 border border-slate-200">
              <h2 className="text-xl font-display font-bold text-slate-800 mb-6 flex items-center gap-2">
                <Briefcase className="text-[#001c3a]" />
                {editingDeal.id ? 'Editar Negocio' : 'Nuevo Negocio'}
              </h2>
              <form onSubmit={handleSaveDeal} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Nombre del Negocio</label>
                  <input
                    required
                    type="text"
                    value={editingDeal.name || ''}
                    onChange={(e) => setEditingDeal({...editingDeal, name: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    placeholder="Ej. Proyecto Climatización"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Empresa</label>
                    <SearchableAccountSelect
                      accounts={accounts}
                      value={editingDeal.accountId || ''}
                      onChange={(id) => {
                        const currentName = editingDeal.name || '';
                        const acc = accounts.find(a => a.id === id);
                        const bl = businessLines.find(b => b.id === editingDeal.businessLineId);
                        
                        const getBlCode = (name: string) => {
                          const words = name.trim().split(/\s+/);
                          return words.length > 1 ? words.map(w => w[0]).join('').toUpperCase().substring(0, 4) : name.substring(0, 4).toUpperCase();
                        };

                        let autoName = currentName;
                        if (!currentName || currentName.startsWith('Nuevo Negocio ') || currentName.includes(' - ')) {
                          if (acc && bl) autoName = `${getBlCode(bl.name)} - ${acc.name}`;
                          else if (acc) autoName = `Nuevo Negocio - ${acc.name}`;
                        }
                        setEditingDeal({...editingDeal, accountId: id, contactId: '', name: autoName});
                      }}
                    />
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Contacto (Opcional)</label>
                    <select
                      value={editingDeal.contactId || ''}
                      onChange={(e) => setEditingDeal({...editingDeal, contactId: e.target.value})}
                      disabled={!editingDeal.accountId}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50 disabled:opacity-50"
                    >
                      <option value="">Sin contacto</option>
                      {contacts.filter(c => c.accountId === editingDeal.accountId).map(contact => (
                        <option key={contact.id} value={contact.id}>{contact.name || contact.email}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Monto Estimado (â‚¬)</label>
                    <input
                      type="number"
                      value={editingDeal.amount || ''}
                      onChange={(e) => setEditingDeal({...editingDeal, amount: e.target.value ? parseFloat(e.target.value) : null})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                      placeholder="0.00"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Probabilidad (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={editingDeal.probability || ''}
                      onChange={(e) => setEditingDeal({...editingDeal, probability: e.target.value ? parseFloat(e.target.value) : null})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                      placeholder="Ej: 50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Etapa</label>
                    <select
                      required
                      value={editingDeal.stage || DealStage.LEAD}
                      onChange={(e) => setEditingDeal({...editingDeal, stage: e.target.value as DealStage})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    >
                      {DEAL_STAGES.map(stage => (
                        <option key={stage.value} value={stage.value}>{stage.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Línea de Negocio</label>
                    <select
                      required
                      value={editingDeal.businessLineId || ''}
                      onChange={(e) => {
                        const newBlId = e.target.value;
                        const currentName = editingDeal.name || '';
                        const acc = accounts.find(a => a.id === editingDeal.accountId);
                        const bl = businessLines.find(b => b.id === newBlId);

                        const getBlCode = (name: string) => {
                          const words = name.trim().split(/\s+/);
                          return words.length > 1 ? words.map(w => w[0]).join('').toUpperCase().substring(0, 4) : name.substring(0, 4).toUpperCase();
                        };

                        let autoName = currentName;
                        if (!currentName || currentName.startsWith('Nuevo Negocio ') || currentName.includes(' - ')) {
                          if (acc && bl) autoName = `${getBlCode(bl.name)} - ${acc.name}`;
                          else if (bl) autoName = `${getBlCode(bl.name)}`;
                        }
                        setEditingDeal({...editingDeal, businessLineId: newBlId, name: autoName});
                      }}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    >
                      <option value="" disabled>Seleccionar...</option>
                      {businessLines.map(bl => (
                        <option key={bl.id} value={bl.id}>{bl.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Fecha de Cierre Estimada / Real</label>
                    <input
                      type="date"
                      value={editingDeal.closeDate ? editingDeal.closeDate.split('T')[0] : ''}
                      onChange={(e) => setEditingDeal({...editingDeal, closeDate: e.target.value ? new Date(e.target.value).toISOString() : null})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/50"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Responsable</label>
                    <select
                      value={editingDeal.userId || ''}
                      onChange={(e) => setEditingDeal({...editingDeal, userId: e.target.value || null})}
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/20 focus:bg-white transition-all duration-200"
                    >
                      <option value="">Sin asignar</option>
                      {crmUsers.map(u => (
                        <option key={u.id} value={u.id}>{(u as any).display_name || u.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button type="button" onClick={() => { setShowDealModal(false); setCreatingDealForActivityId(null); }} className="px-4 py-2.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-sm transition-all active:scale-95">Cancelar</button>
                  <button type="submit" disabled={isSubmitting} className="px-6 py-2.5 bg-secondary text-white hover:bg-secondary-container rounded-xl font-bold text-sm disabled:opacity-50 flex items-center gap-2 transition-all active:scale-95 shadow-md hover:shadow-lg">
                    {isSubmitting && <RefreshCw size={14} className="animate-spin" />}
                    Guardar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- PANEL LATERAL: DEAL TIMELINE --- */}
      <AnimatePresence>
        {viewingDeal && (
          <div className="fixed inset-0 z-[55] flex justify-end">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setViewingDeal(null)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div 
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="bg-white shadow-2xl w-full max-w-lg relative z-10 h-full flex flex-col border-l border-slate-200"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">{viewingDeal.name}</h2>
                  <p className="text-sm text-slate-500">{viewingDeal.account?.name} &bull; {viewingDeal.amount ? new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(viewingDeal.amount) : 'Sin monto'}</p>
                </div>
                <button onClick={() => setViewingDeal(null)} className="p-2 text-slate-400 hover:bg-slate-200 rounded-full">
                  <X size={20} />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 bg-white custom-scrollbar relative">
                <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                  <Calendar size={18} className="text-secondary" /> Historial de Actividades
                </h3>
                
                <div className="space-y-6 relative z-10">
                  {dealActivities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map(act => {
                    
                    return (
                    <div key={act.id} className="relative">
                      {/* Parent Activity */}
                      <div className="flex gap-4">
                        <div className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-white shadow-sm z-10 ${getActivityColor(act.activityType).replace('text-', 'bg-').replace('bg-', 'bg-').replace('100', '500')}`}>
                           {getActivityIcon(act.activityType)}
                        </div>
                        <div className={`bg-white border ${act.id === highlightedActivityId ? 'border-amber-400 shadow-[0_0_0_3px_rgba(251,191,36,0.2)] bg-amber-50/50' : 'border-slate-200'} rounded-xl p-4 flex-1 relative z-10 transition-all duration-700`}>
                          <div className="flex justify-between items-start mb-2">
                            <h4 className="font-bold text-slate-800 text-sm">{act.subject}</h4>
                            <span className="text-xs text-slate-400">{new Date(act.createdAt).toLocaleDateString()}</span>
                          </div>
                          {act.notes && <p className="text-sm text-slate-600 mb-3 whitespace-pre-wrap leading-relaxed">{act.notes}</p>}
                          
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded">{getActivityTypeLabel(act.activityType)}</span>
                              {act.result && <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded">{getActivityResultLabel(act.result)}</span>}
                            </div>
                            <button onClick={() => {
                              setEditingActivity({ accountId: viewingDeal.accountId, dealId: viewingDeal.id, parentActivityId: act.id, activityType: ActivityType.SEGUIMIENTO, userId: user?.id || '' });
                              setShowActivityModal(true);
                            }} className="text-xs font-bold text-secondary hover:underline flex items-center gap-1">
                              <Plus size={12}/> Responder
                            </button>
                          </div>
                        </div>
                      </div>
                      

                    </div>
                  )})}
                  
                  {dealActivities.length === 0 && (
                    <div className="text-center text-slate-400 text-sm py-10 bg-slate-50 rounded-xl border border-slate-200 border-dashed">
                      No hay actividades registradas en este negocio.
                    </div>
                  )}
                </div>
              </div>
              
              <div className="p-4 border-t border-slate-100 bg-white">
                <button onClick={() => {
                  setEditingActivity({ accountId: viewingDeal.accountId, dealId: viewingDeal.id, userId: user?.id || '' });
                  setShowActivityModal(true);
                }} className="w-full py-3 bg-[#001c3a] text-white rounded-xl font-bold text-sm hover:bg-slate-800 flex justify-center items-center gap-2">
                  <Plus size={16} /> Añadir Actividad
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- MODAL: CONFIRMAR BORRADO --- */}
      <AnimatePresence>
        {deletingId && (
          <div key="delete-modal" className="fixed inset-0 z-[60] flex items-center justify-center px-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !isSubmitting && setDeletingId(null)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-2xl shadow-2xl p-6 md:p-8 w-full max-w-sm relative z-10 border border-slate-200">
              <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertCircle size={24} />
              </div>
              <h3 className="text-xl font-display font-bold text-center text-slate-800 mb-2">
                Â¿Eliminar {deletingId.type === 'account' ? 'Empresa' : deletingId.type === 'activity' ? 'Actividad' : deletingId.type === 'deal' ? 'Negocio' : 'Contacto'}?
              </h3>
              <p className="text-sm text-center text-slate-500 mb-6 leading-relaxed">
                Esta acción es permanente y no se puede deshacer. {deletingId.type === 'account' && 'Se eliminarán también todos los contactos asociados a esta empresa.'}
              </p>
              
              <div className="flex items-center gap-3 w-full">
                <button onClick={() => setDeletingId(null)} disabled={isSubmitting} className="flex-1 py-2.5 px-4 bg-slate-100 text-slate-700 rounded-xl font-bold text-sm hover:bg-slate-200 transition-all active:scale-95">Cancelar</button>
                <button onClick={handleDeleteConfirm} disabled={isSubmitting} className="flex-1 py-2.5 px-4 bg-red-600 text-white rounded-xl font-bold text-sm hover:bg-red-700 flex justify-center items-center gap-2 transition-all active:scale-95 shadow-md hover:shadow-lg">
                  {isSubmitting ? <RefreshCw size={14} className="animate-spin" /> : 'Sí, eliminar'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showQuotationModal && (
        <CreateQuotationModal
          key="quotation-modal"
          deal={creatingQuotationForDeal}
          deals={deals}
          onClose={() => { setShowQuotationModal(false); setCreatingQuotationForDeal(null); }}
          onSuccess={(id) => {
            setShowQuotationModal(false);
            setCreatingQuotationForDeal(null);
            fetchData();
            setActiveTab('quotations');
            setViewingQuotationId(id);
          }}
        />
      )}

      <Record360Modal
        key="record360-modal"
        focus={record360}
        onClose={() => setRecord360(null)}
        onNavigate={(type, id) => {
          const prevRecord = record360;
          setRecord360(null);
          switch (type) {
            case 'account': {
              setActiveTab('accounts');
              const targetId = id;
              const filteredIdx = filteredAccounts.findIndex(a => a.id === targetId);
              if (filteredIdx !== -1) {
                setAccountsPage(Math.floor(filteredIdx / ITEMS_PER_PAGE) + 1);
              } else {
                setAccountsFilters({ name: '', cif: '', sector: '', sectors: [], city: '', email: '', phone: '', activityStatus: 'ALL', startDate: '', endDate: '', orderBy: 'createdAt', orderDir: 'desc' });
                setSearchQuery('');
                const allIdx = accounts.findIndex(a => a.id === targetId);
                if (allIdx !== -1) {
                  setAccountsPage(Math.floor(allIdx / ITEMS_PER_PAGE) + 1);
                }
              }
              setHighlightedAccountId(targetId);
              setTimeout(() => setHighlightedAccountId(null), 3500);
              break;
            }
            case 'contact': {
              setActiveTab('contacts');
              const targetId = id;
              const filteredIdx = filteredContacts.findIndex(c => c.id === targetId);
              if (filteredIdx !== -1) {
                setContactsPage(Math.floor(filteredIdx / ITEMS_PER_PAGE) + 1);
              } else {
                setContactsFilters({ name: '', email: '', phone: '', position: '', accountId: '', sector: '', sectors: [], startDate: '', endDate: '', activityStatus: 'ALL', commercialStatus: 'ALL', orderBy: 'createdAt', orderDir: 'desc' });
                setSearchQuery('');
                const allIdx = contacts.findIndex(c => c.id === targetId);
                if (allIdx !== -1) {
                  setContactsPage(Math.floor(allIdx / ITEMS_PER_PAGE) + 1);
                }
              }
              setExpandedContactId(targetId);
              setHighlightedContactId(targetId);
              setTimeout(() => setHighlightedContactId(null), 3500);
              break;
            }
            case 'deal':
              setActiveTab('deals');
              const deal = deals.find(d => d.id === id);
              if (deal) {
                setViewingDeal(deal);
                setHighlightedDealId(deal.id);
                if (prevRecord?.type === 'activity') {
                  setHighlightedActivityId(prevRecord.id);
                  setTimeout(() => setHighlightedActivityId(null), 3000);
                }
              }
              break;
            case 'quotation':
              setActiveTab('quotations');
              setViewingQuotationId(id);
              break;
            case 'activity':
              setActiveTab('dashboard');
              setExpandedDashboardActivityId(id);
              setHighlightedActivityId(id);
              setTimeout(() => setHighlightedActivityId(null), 3500);
              break;
          }
        }}
      />

      <BulkActivityModal
        key="bulk-activity-modal"
        isOpen={showBulkActivityModal}
        onClose={() => setShowBulkActivityModal(false)}
        onSubmit={handleBulkSubmit}
        users={users}
        currentUserId={user?.id || ''}
      />

      {showBulkRescheduleModal && (
        <BulkRescheduleModal
          key="bulk-reschedule-modal"
          isOpen={showBulkRescheduleModal}
          onClose={() => setShowBulkRescheduleModal(false)}
          selectedCount={selectedActivities.size}
          onSubmit={handleBulkReschedule}
        />
      )}

      {showBulkEditActivitiesModal && (
        <BulkEditActivitiesModal
          key="bulk-edit-modal"
          isOpen={showBulkEditActivitiesModal}
          onClose={() => setShowBulkEditActivitiesModal(false)}
          selectedCount={selectedActivities.size}
          users={users}
          onSubmit={handleBulkEditActivities}
        />
      )}

      <AnimatePresence>
        {showBulkDeleteConfirmModal && (
          <div key="bulk-delete-confirm-modal" className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowBulkDeleteConfirmModal(false)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md relative z-10 border border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mb-4 shadow-xs">
                <Trash2 size={22} />
              </div>
              <h3 className="text-base font-bold text-slate-800">
                ¿Eliminar {selectedActivities.size} {selectedActivities.size === 1 ? 'actividad' : 'actividades'}?
              </h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Esta acción eliminará permanentemente las actividades seleccionadas de la base de datos. No se podrá deshacer.
              </p>
              <div className="flex justify-end items-center gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => setShowBulkDeleteConfirmModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleBulkDeleteActivities}
                  className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-md transition-all active:scale-95"
                >
                  Sí, eliminar definitivamente
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {completingActivity && (
          <div key="quick-complete-modal" className="fixed inset-0 z-[60] flex items-center justify-center px-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !isSubmitting && setCompletingActivity(null)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-2xl shadow-2xl p-6 md:p-8 w-full max-w-lg relative z-10 border border-slate-200">
              <div className="flex justify-between items-start mb-6">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <PhoneCall className="text-slate-500" size={20} />
                  Completar: {getActivityTypeLabel(completingActivity.activityType)}: {completingActivity.contact?.name || 'Sin contacto'}
                </h2>
                <button onClick={() => setCompletingActivity(null)} className="text-slate-400 hover:bg-slate-100 p-1 rounded-full"><X size={20} /></button>
              </div>

              <form onSubmit={handleCompleteActivity}>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {ACTIVITY_RESULT_OPTIONS.map(res => (
                    <button
                      key={res.value}
                      type="button"
                      onClick={() => setCompletingResult(res.value)}
                      className={`px-3 py-2 text-sm font-medium rounded-lg border flex items-center gap-2 transition-all ${completingResult === res.value ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                    >
                      <div className={`w-3 h-3 rounded-full border ${completingResult === res.value ? 'border-blue-500 bg-blue-500' : 'border-slate-300'}`} />
                      {res.label}
                    </button>
                  ))}
                </div>

                <textarea
                  value={completingNotes}
                  onChange={(e) => setCompletingNotes(e.target.value)}
                  placeholder="Notas... (usa @nombre para etiquetar a un compañero)"
                  className="w-full h-24 p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm mb-6 resize-none focus:outline-none focus:ring-2 focus:ring-[#001c3a]/30"
                />

                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 mb-6">
                  <label className="flex items-center gap-2 cursor-pointer mb-3">
                    <input type="checkbox" checked={scheduleNext} onChange={(e) => setScheduleNext(e.target.checked)} className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500" />
                    <span className="font-bold text-sm text-slate-700">Programar siguiente</span>
                  </label>

                  {scheduleNext && (
                    <div className="space-y-3 mt-3">
                      <input 
                        type="text"
                        value={nextActivitySubject}
                        onChange={(e) => setNextActivitySubject(e.target.value)}
                        placeholder="Asunto de la actividad..."
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                      />
                      <div className="flex gap-2">
                        <select
                          value={nextActivityType}
                          onChange={(e) => setNextActivityType(e.target.value as ActivityType)}
                          className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                        >
                          {Object.values(ActivityType).map(t => (
                            <option key={t} value={t}>{getActivityTypeLabel(t)}</option>
                          ))}
                        </select>
                        <input
                          type="time"
                          value={nextActivityTime}
                          onChange={(e) => setNextActivityTime(e.target.value)}
                          className="w-28 px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                        />
                      </div>
                      
                      <div className="flex gap-2 items-center">
                        <div className="flex gap-1">
                          {[1, 2, 3].map(days => (
                            <button
                              key={days}
                              type="button"
                              onClick={() => {
                                const d = new Date();
                                d.setDate(d.getDate() + days);
                                setNextActivityDate(d.toISOString().split('T')[0]);
                              }}
                              className="px-2 py-1.5 bg-white border border-slate-200 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              +{days}
                            </button>
                          ))}
                        </div>
                        <input
                          type="date"
                          value={nextActivityDate}
                          onChange={(e) => setNextActivityDate(e.target.value)}
                          className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                        />
                      </div>

                      <select
                        value={nextActivityUserId}
                        onChange={(e) => setNextActivityUserId(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#001c3a]/20 focus:bg-white transition-all duration-200"
                      >
                        <option value="">{user?.name} (Tú)</option>
                        {crmUsers.filter(u => {
                          if (u.id === user?.id) return false;
                          const depto = (u as any).department?.name?.toUpperCase() || '';
                          return depto === 'OPERACIONES' || depto === 'VENTAS' || depto === 'COMERCIAL';
                        }).map(u => (
                          <option key={u.id} value={u.id}>{(u as any).display_name || u.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 bg-[#4F688A] hover:bg-[#3D5270] text-white rounded-xl font-bold text-sm shadow-md transition-all active:scale-95 flex justify-center items-center gap-2"
                >
                  {isSubmitting ? <RefreshCw size={16} className="animate-spin" /> : (scheduleNext ? 'Completar y programar siguiente' : 'Completar actividad')}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal de Fusión de Empresas o Contactos */}
      <MergeEntitiesModal
        isOpen={mergeModalConfig.isOpen}
        onClose={() => setMergeModalConfig(prev => ({ ...prev, isOpen: false }))}
        type={mergeModalConfig.type}
        entityA={mergeModalConfig.entityA}
        entityB={mergeModalConfig.entityB}
        allEntities={mergeModalConfig.type === 'account' ? accounts : contacts}
        onSuccess={(msg) => {
          showNotification(msg, 'success');
          setSelectedAccounts(new Set());
          setSelectedContacts(new Set());
          setIsBulkSelectionMode(false);
          setIsBulkSelectionModeContacts(false);
          fetchData();
        }}
      />

      <div className="hidden">
        <ActivityKpiPdfReport ref={pdfRef} data={pdfData?.data} filtersInfo={pdfData?.filtersInfo || ''} />
      </div>
    </div>
  );
}



