// Configuration
// API rodando no seu computador (pasta dcc060-clinica-medica, npm run dev)
const API_BASE_URL = 'http://localhost:3000/api';
// Versão publicada antiga (não funciona mais: o banco do Neon foi desativado)
//const API_BASE_URL = 'https://dcc060-clinica-medica.onrender.com/api';


// Global variables
let patients = [];          // pacientes já carregados na tela
let totalPacientes = 0;     // total que bate com a busca (no banco)
let paginaAtual = 1;
const POR_PAGINA = 50;
let editingPatientId = null;

// DOM Elements
const patientsTab = document.getElementById('patients');
const addPatientTab = document.getElementById('add-patient');
const patientsList = document.getElementById('patients-list');
const loading = document.getElementById('loading');
const patientForm = document.getElementById('patient-form');
const editForm = document.getElementById('edit-form');
const editModal = document.getElementById('edit-modal');
const alert = document.getElementById('alert');
const alertMessage = document.getElementById('alert-message');

// Initialize application
document.addEventListener('DOMContentLoaded', function () {
    loadPatients();
    setupFormSubmissions();
    setupInputMasks();
});

// Tab Management
function showTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });

    // Remove active class from all buttons
    document.querySelectorAll('.tab-button').forEach(button => {
        button.classList.remove('active');
    });

    // Show selected tab
    document.getElementById(tabName).classList.add('active');

    // Add active class to clicked button
    event.target.classList.add('active');

    // Load patients if switching to patients tab
    if (tabName === 'patients') {
        loadPatients();
    }
}

// API Functions
async function apiRequest(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
        }

        // Handle 204 No Content responses
        if (response.status === 204) {
            return null;
        }

        return await response.json();
    } catch (error) {
        console.error('API Request failed:', error);
        throw error;
    }
}

// Carrega pacientes da API. A busca é feita no banco (nome ou CPF) e a
// lista vem em páginas de 50; "Carregar mais" busca a página seguinte.
async function loadPatients(maisUmaPagina = false) {
    const busca = document.getElementById('searchInput').value.trim();
    paginaAtual = maisUmaPagina ? paginaAtual + 1 : 1;
    try {
        if (!maisUmaPagina) showLoading(true);
        const params = new URLSearchParams({ busca, pagina: paginaAtual, limite: POR_PAGINA });
        const resposta = await apiRequest(`/pacientes?${params}`);
        totalPacientes = resposta.total;
        patients = maisUmaPagina ? patients.concat(resposta.pacientes) : resposta.pacientes;
        renderPatients(patients);
    } catch (error) {
        console.error('Error loading patients:', error);
        showAlert(`Erro ao carregar pacientes: ${error.message}`, 'error');
        renderPatients([]);
    } finally {
        showLoading(false);
    }
}

// Render patients list
function renderPatients(patientsToRender) {
    const patientsList = document.getElementById('patients-list');

    const contador = document.getElementById('patients-count');
    if (contador) {
        contador.textContent = totalPacientes
            ? `Mostrando ${patientsToRender.length.toLocaleString('pt-BR')} de ${totalPacientes.toLocaleString('pt-BR')} pacientes`
            : '';
    }

    if (!patientsToRender || patientsToRender.length === 0) {
        patientsList.innerHTML = `
            <div class="no-patients">
                <i class="fas fa-users"></i>
                <p>Nenhum paciente encontrado</p>
                <small>Adicione um novo paciente para começar</small>
            </div>
        `;
        return;
    }

    patientsList.innerHTML = patientsToRender.map(patient => `
        <div class="patient-item">
            <div class="patient-content">
                <span class="patient-name">
                    ${esc(patient.nome)}
                    <small style="display:block; color:#6c757d; font-weight:normal;">
                        ${esc(patient.cidade)}/${esc(patient.uf)} · ${esc(patient.convenio_nome || 'Particular')}
                    </small>
                </span>
                <div class="patient-actions">
                    <button class="btn-action btn-view" onclick="viewPatientDetails(${patient.id_paciente})" title="Visualizar">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn-action btn-edit" onclick="editPatient(${patient.id_paciente})" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-action btn-delete" onclick="deletePatient(${patient.id_paciente})" title="Excluir">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        </div>
    `).join('') + (patientsToRender.length < totalPacientes ? `
        <button class="btn btn-secondary load-more-btn" onclick="loadPatients(true)">
            <i class="fas fa-chevron-down"></i> Carregar mais
        </button>` : '');
}

// Função para exibir os detalhes do paciente em um modal
// (busca o paciente na API para trazer também o total de consultas)
async function viewPatientDetails(id) {
    let patient;
    try {
        patient = await apiRequest(`/pacientes/${id}`);
    } catch (error) {
        showAlert(`Erro ao carregar paciente: ${error.message}`, 'error');
        return;
    }

    // Cria o modal de visualização se não existir
    let viewModal = document.getElementById('view-modal');
    if (!viewModal) {
        viewModal = document.createElement('div');
        viewModal.id = 'view-modal';
        viewModal.className = 'modal';
        document.body.appendChild(viewModal);

        viewModal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Detalhes do Paciente</h3>
                    <button class="close-btn" onclick="closeViewModal()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="patient-view-form">
                    <div class="form-grid">
                        <div class="form-group">
                            <label>Nome Completo</label>
                            <div class="view-field" id="view-nome"></div>
                        </div>
                        <div class="form-group">
                            <label>CPF</label>
                            <div class="view-field" id="view-cpf"></div>
                        </div>
                        <div class="form-group">
                            <label>Telefone</label>
                            <div class="view-field" id="view-telefone"></div>
                        </div>
                        <div class="form-group">
                            <label>Email</label>
                            <div class="view-field" id="view-email"></div>
                        </div>
                        <div class="form-group">
                            <label>Data de Nascimento</label>
                            <div class="view-field" id="view-data_nascimento"></div>
                        </div>
                        <div class="form-group">
                            <label>Convênio</label>
                            <div class="view-field" id="view-convenio"></div>
                        </div>
                        <div class="form-group">
                            <label>Consultas registradas</label>
                            <div class="view-field" id="view-consultas"></div>
                        </div>
                        <div class="form-group full-width">
                            <label>Endereço</label>
                            <div class="view-field" id="view-endereco"></div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // Preenche os campos com os dados do paciente
    document.getElementById('view-nome').textContent = patient.nome || 'Não informado';
    document.getElementById('view-cpf').textContent = patient.cpf || 'Não informado';
    document.getElementById('view-telefone').textContent = patient.telefone || 'Não informado';
    document.getElementById('view-email').textContent = patient.email || 'Não informado';
    document.getElementById('view-data_nascimento').textContent = patient.data_nascimento
        ? `${formatDate(patient.data_nascimento)} (${patient.idade} anos)` : 'Não informado';
    document.getElementById('view-convenio').textContent = patient.convenio_nome
        ? `${patient.convenio_nome} (carteirinha ${patient.carteirinha_numero})` : 'Particular';
    document.getElementById('view-consultas').textContent = patient.total_consultas ?? 0;
    document.getElementById('view-endereco').textContent = formatEndereco(patient);

    // Exibe o modal
    viewModal.style.display = 'block';
}

// Formata 'AAAA-MM-DD' como 'DD/MM/AAAA' sem passar por Date (evita erro de fuso)
function formatDate(dateString) {
    if (!dateString) return '';
    const [ano, mes, dia] = dateString.slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
}

function formatEndereco(p) {
    const linha1 = [p.logradouro, p.numero].filter(Boolean).join(', ');
    const comp = p.complemento ? ` - ${p.complemento}` : '';
    return `${linha1}${comp} - ${p.bairro}, ${p.cidade}/${p.uf} - CEP ${p.cep}`;
}

// Evita que nomes com < ou > quebrem a página
function esc(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

// Função para fechar o modal (genérica para qualquer modal)
function closeViewModal() {
    const viewModal = document.getElementById('view-modal');
    if (viewModal) {
        viewModal.style.display = 'none';
    }
}

// Busca: espera o usuário parar de digitar (300 ms) e consulta o banco
let timerBusca = null;
function filterPatients() {
    clearTimeout(timerBusca);
    timerBusca = setTimeout(() => loadPatients(), 300);
}

// Create new patient
async function createPatient(patientData) {
    const formattedPatient = {
        ...patientData,
        data_nascimento: formatDateForDB(patientData.data_nascimento)
    };

    try {
        await apiRequest('/pacientes', {
            method: 'POST',
            body: JSON.stringify(formattedPatient)
        });

        showAlert('Paciente criado com sucesso!', 'success');
        resetForm();
        closeAddPatientModal();
        await loadPatients();
    } catch (error) {
        console.error('Error creating patient:', error);
        showAlert(`Erro ao criar paciente: ${error.message}`, 'error');
    }
}

function formatDateForDB(dateString) {
    if (!dateString) return null;

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
        return dateString;
    }

    if (dateString.includes('/')) {
        const [day, month, year] = dateString.split('/');
        return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }

    return dateString;
}

// Edit patient
function editPatient(id) {
    const patient = patients.find(p => p.id_paciente === id);
    if (!patient) return;

    editingPatientId = id;

    // Populate edit form
    document.getElementById('edit-nome').value = patient.nome || '';
    document.getElementById('edit-cpf').value = patient.cpf || '';
    document.getElementById('edit-telefone').value = patient.telefone || '';
    document.getElementById('edit-email').value = patient.email || '';
    document.getElementById('edit-data_nascimento').value = patient.data_nascimento || '';
    ['cep', 'cidade', 'uf', 'bairro', 'logradouro', 'numero', 'complemento'].forEach(campo => {
        document.getElementById(`edit-${campo}`).value = patient[campo] || '';
    });

    editModal.style.display = 'block';
}

// Update patient
async function updatePatient(patientData) {
    try {
        await apiRequest(`/pacientes/${editingPatientId}`, {
            method: 'PUT',
            body: JSON.stringify(patientData)
        });

        showAlert('Paciente atualizado com sucesso!', 'success');
        closeModal();
        await loadPatients();
    } catch (error) {
        console.error('Error updating patient:', error);
        showAlert(`Erro ao atualizar paciente: ${error.message}`, 'error');
    }
}

// Delete patient
async function deletePatient(id) {
    const patient = patients.find(p => p.id_paciente === id);
    if (!patient) return;

    if (!confirm(`Tem certeza que deseja excluir o paciente "${patient.nome}"?`)) {
        return;
    }

    try {
        await apiRequest(`/pacientes/${id}`, {
            method: 'DELETE'
        });

        showAlert('Paciente excluído com sucesso!', 'success');
        await loadPatients();
    } catch (error) {
        console.error('Error deleting patient:', error);
        showAlert(`Erro ao excluir paciente: ${error.message}`, 'error');
    }
}

// Form handling
function setupFormSubmissions() {
    patientForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(patientForm);
        const patientData = Object.fromEntries(formData.entries());

        // Clean up empty values
        Object.keys(patientData).forEach(key => {
            if (patientData[key] === '') {
                delete patientData[key];
            }
        });

        await createPatient(patientData);
    });

    editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(editForm);
        const patientData = Object.fromEntries(formData.entries());

        // Clean up empty values
        Object.keys(patientData).forEach(key => {
            if (patientData[key] === '') {
                delete patientData[key];
            }
        });

        await updatePatient(patientData);
    });
}

// Input masks
function setupInputMasks() {
    // CPF mask
    document.querySelectorAll('input[name="cpf"]').forEach(input => {
        input.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            value = value.replace(/(\d{3})(\d)/, '$1.$2');
            value = value.replace(/(\d{3})(\d)/, '$1.$2');
            value = value.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
            e.target.value = value;
        });
    });

    // CEP mask + busca cidade/UF se o CEP já estiver cadastrado no banco
    document.querySelectorAll('input[name="cep"]').forEach(input => {
        input.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '').slice(0, 8);
            value = value.replace(/(\d{5})(\d)/, '$1-$2');
            e.target.value = value;
        });
        input.addEventListener('blur', async (e) => {
            const cep = e.target.value.replace(/\D/g, '');
            if (cep.length !== 8) return;
            const form = e.target.form;
            try {
                const dados = await apiRequest(`/ceps/${cep}`);
                form.querySelector('[name="cidade"]').value = dados.cidade;
                form.querySelector('[name="uf"]').value = dados.uf;
            } catch {
                // CEP novo: o usuário digita cidade e UF, e a API cadastra o CEP
            }
        });
    });

    // Phone mask
    document.querySelectorAll('input[name="telefone"]').forEach(input => {
        input.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            value = value.replace(/(\d{2})(\d)/, '($1) $2');
            value = value.replace(/(\d)(\d{4})$/, '$1-$2');
            e.target.value = value;
        });
    });
}

// Modal functions
function closeModal() {
    editModal.style.display = 'none';
    editingPatientId = null;
}

// Close modal when clicking outside
window.addEventListener('click', (e) => {
    if (e.target === editModal) {
        closeModal();
    }
});

// Reset form
function resetForm() {
    patientForm.reset();
}

// Utility functions
function showLoading(show) {
    loading.style.display = show ? 'block' : 'none';
}

function showAlert(message, type = 'success') {
    alertMessage.textContent = message;
    alert.className = `alert ${type}`;
    alert.style.display = 'flex';

    // Auto hide after 5 seconds
    setTimeout(hideAlert, 5000);
}

function hideAlert() {
    alert.style.display = 'none';
}

// Handle escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeModal();
        hideAlert();
    }
});

function openAddPatientModal() {
    document.getElementById('add-patient-modal').style.display = 'block';
}

function closeAddPatientModal() {
    document.getElementById('add-patient-modal').style.display = 'none';
}

// Fechar modal quando clicar fora do conteúdo
window.onclick = function (event) {
    const addModal = document.getElementById('add-patient-modal');
    const editModal = document.getElementById('edit-modal');

    if (event.target == addModal) {
        closeAddPatientModal();
    }
    if (event.target == editModal) {
        closeModal();
    }
}
