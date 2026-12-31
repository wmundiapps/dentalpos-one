import { Router } from 'express'

import { authMiddleware } from '../middleware/auth'
import tenantMiddleware from '../middleware/tenant'

import * as authController from '../controllers/authController'
import * as userController from '../controllers/userController'
import * as clinicController from '../controllers/clinicController'
import * as doctorController from '../controllers/doctorController'
import * as patientController from '../controllers/patientController'
import * as appointmentController from '../controllers/appointmentController'
import * as chargeController from '../controllers/chargeController'
import * as membershipController from '../controllers/membershipController'
import * as asaasSetupController from '../controllers/asaasSetupController'
import * as dashboardResultsController from '../controllers/dashboardResultsController'
import * as dashboardNumbersController from '../controllers/dashboardNumbersController'
import * as absenceRecallController from '../controllers/absenceRecallController'
import * as financeCheckController from '../controllers/financeCheckController'
import * as financialHoldController from '../controllers/financialHoldController'
import * as dunningController from '../controllers/dunningController'
import * as payoutController from '../controllers/payoutController'
import * as labOrderController from '../controllers/labOrderController'
import * as labNotificationController from '../controllers/labNotificationController'
import * as procedureDurationController from '../controllers/procedureDurationController'
import * as teamController from '../controllers/teamController'
import * as pendingAlertController from '../controllers/pendingAlertController'
import * as publicBookingController from '../controllers/publicBookingController'
import * as autoBookingController from '../controllers/autoBookingController'
import * as autoCampaignController from '../controllers/autoCampaignController'
import * as scheduleController from '../controllers/scheduleController'
import * as checkinController from '../controllers/checkinController'
import * as vault from '../controllers/vaultController'
import * as tvPanelController from '../controllers/tvPanelController'
import * as renegotiationController from '../controllers/renegotiationController'
import * as emailMarketingController from '../controllers/emailMarketingController'
import * as academicController from '../controllers/academicController'
import * as budgetController from '../controllers/budgetController'
import * as paymentController from '../controllers/paymentController'
import * as evolutionSignatureController from '../controllers/evolutionSignatureController'
import * as appointmentMarkerController from '../controllers/appointmentMarkerController'
import * as nextProcedureController from '../controllers/nextProcedureController'
import * as financialController from '../controllers/financialController'
import * as entityFinanceController from '../controllers/entityFinanceController'
import * as settlementController from '../controllers/settlementController'
import * as financialPlanningController from '../controllers/financialPlanningController'
import * as paymentProviderController from '../controllers/paymentProviderController'
import * as feedbackController from '../controllers/feedbackController'
import * as importController from '../controllers/importController'
import * as labServiceOrderController from '../controllers/labServiceOrderController'
import * as cronController from '../controllers/cronController'
import * as subscriptionController from '../controllers/subscriptionController'
import * as finderController from '../controllers/finderController'
import * as marketingController from '../controllers/marketingController'
import * as dueRemindersController from '../controllers/dueRemindersController'
import * as receptionAlertController from '../controllers/receptionAlertController'
import * as quickSignupController from '../controllers/quickSignupController'
import * as salesEngineController from '../controllers/salesEngineController'
import * as pricingController from '../controllers/pricingController'
import * as offsmartController from '../controllers/offsmartController'
import * as greetingController from '../controllers/greetingController'
import * as operationsController from '../controllers/operationsController'
import * as clubController from '../controllers/clubController'
import * as managerResetController from '../controllers/managerResetController'
import * as platformFeedbackController from '../controllers/platformFeedbackController'
import * as featureTrialController from '../controllers/featureTrialController'
import * as splitModeController from '../controllers/splitModeController'
import * as accessController from '../controllers/accessController'
import * as auditController from '../controllers/auditController'
import * as settingsController from '../controllers/settingsController'
import * as sessionController from '../controllers/sessionController'
import * as clinicalController from '../controllers/clinicalController'
import * as laboratoryController from '../controllers/laboratoryController'
import * as designController from '../controllers/designController'
import * as hrController from '../controllers/hrController'
import * as twoFactor from '../controllers/twoFactorController'
import * as stockPartners from '../controllers/stockPartnerController'
import * as dailyCash from '../controllers/dailyCashController'
import * as security from '../controllers/securityController'
import * as face from '../controllers/faceController'
import { portalAuth } from '../services/hrPortalService'
import { requireHrVault } from '../services/hrVaultService'
import { poloAuth } from '../services/hrWorkplaceService'
import * as condoSplit from '../controllers/condoSplitController'
import * as followUp from '../controllers/followUpController'
import * as hrTime from '../controllers/hrTimeController'
import * as revahController from '../controllers/revahController'
import * as salesController from '../controllers/salesController'
import * as stockController from '../controllers/stockController'
import * as platformController from '../controllers/platformController'
import * as revahSenderController from '../controllers/revahSenderController'
import * as aiController from '../controllers/aiController'
import * as platformBillingController from '../controllers/platformBillingController'
import * as revahChatbotController from '../controllers/revahChatbotController'
import * as revahBridgeController from '../controllers/revahBridgeController'
import * as leadDiscoveryController from '../controllers/leadDiscoveryController'
import * as webhookController from '../controllers/webhookController'
import * as backofficeController from '../controllers/backofficeController'
import * as fiscalController from '../controllers/fiscalController'
import * as platformReadinessController from '../controllers/platformReadinessController'
import * as smartSchedulingController from '../controllers/smartSchedulingController'
import * as demoController from '../controllers/demoController'
import * as debugDemoController from '../controllers/debugDemoController'
import * as landingLeadController from '../controllers/landingLeadController'
import { requirePermission, requireWmundiStaff } from '../middleware/permission'
import clinicalRecordRoutes from './clinicalRecordRoutes'
import dentalChartRoutes from './dentalChartRoutes'
import { specialtyClinicalRoutes } from './specialtyClinicalRoutes'
import specializedClinicalRoutes from './specializedClinicalRoutes'
import * as clinicalDocumentController from '../controllers/clinicalDocumentController'
import * as clinicalFileController from '../controllers/clinicalFileController'
import * as treatmentPlanController from '../controllers/treatmentPlanController'
import * as financialAlertResolutionController from '../controllers/financialAlertResolutionController'
import * as operationalAlertResolutionController from '../controllers/operationalAlertResolutionController'
import { prospectPublicRouter, prospectAdminRouter } from './prospectRoutes'
import * as reportController5787 from '../controllers/reportController5787'
import * as marketController from '../controllers/marketController'
import * as courseSalesController from '../controllers/courseSalesController'
import * as socialController from '../controllers/socialController'

const router = Router()

// ======================
// AUTH
// ======================

router.post('/auth/register', authController.register)
router.post('/auth/login', authController.login)
router.post('/auth/login/2fa', authController.login2fa)
router.get('/auth/2fa/status', authMiddleware, twoFactor.status)
router.post('/auth/2fa/setup', authMiddleware, twoFactor.setup)
router.post('/auth/2fa/enable', authMiddleware, twoFactor.enable)
router.post('/auth/2fa/disable', authMiddleware, twoFactor.disable)
router.post('/auth/2fa/backup-codes', authMiddleware, twoFactor.backupCodes)
router.post('/auth/password-reset/request', authController.requestPasswordReset)
router.post('/auth/password-reset/confirm', authController.resetPassword)
router.get('/marketing/config', marketingController.config)
router.post('/marketing/lead', marketingController.lead)
router.get('/webhooks/whatsapp-sales', marketingController.whatsappVerify)
router.post('/webhooks/whatsapp-sales', marketingController.whatsappInbound)
router.get('/finder/options', finderController.options)
router.post('/finder/lead', finderController.lead)
router.post('/finder/cities/:citySlug/professionals', finderController.reveal)
router.post('/finder/contact', finderController.contact)
router.get('/billing/offer', subscriptionController.offer)
router.get('/billing/cep/:cep', subscriptionController.cep)
router.get('/billing/code', subscriptionController.trialCode)
router.post('/billing/signup', subscriptionController.signup)
router.get('/billing/captcha', quickSignupController.captcha)
router.get('/billing/confirm-email', quickSignupController.confirmEmail)
router.post('/billing/quick-signup', quickSignupController.quickSignup)
router.post('/billing/instant-signup', quickSignupController.instantSignup)
router.get('/public/market/openings', marketController.publicOpenings)
router.get('/public/courses', courseSalesController.list)
router.get('/public/courses/seller-review', courseSalesController.sellerReviewView)
router.post('/public/courses/seller-review', courseSalesController.sellerReviewDo)
router.post('/public/courses/:id/checkout', courseSalesController.checkout)
router.post('/public/market/report', marketController.publicReport)
router.get('/market/review', marketController.reviewView)
router.post('/market/review', marketController.reviewDo)
router.post('/public/market/candidate', marketController.publicCandidate)
router.post('/auth/ticket-login', quickSignupController.ticketLogin)
router.get('/demo/config', demoController.config)
router.post('/demo/register', demoController.register)
router.get('/debug/demo-clinics', debugDemoController.list)
router.post('/debug/demo-clinics/modules', debugDemoController.setModules)
router.post('/landing/lead', landingLeadController.submitLead)
router.post('/landing/lead-event', landingLeadController.submitEvent)
router.get('/auth/me', authMiddleware, tenantMiddleware, sessionController.me)

// PUBLIC WEBHOOKS
router.post('/webhooks/inbound-bills', salesEngineController.inboundWebhook)
router.post('/webhooks/asaas', webhookController.asaas)
router.post('/webhooks/stripe', webhookController.stripe)
router.post('/webhooks/platform-asaas', platformBillingController.webhook)
router.all('/cron/reminders', cronController.reminders)
router.all('/cron/revah-sync', revahBridgeController.cronSync)
router.use(prospectPublicRouter)
router.post('/revah-bridge/webhook/:clinicId', revahBridgeController.webhook)

// PONTO DO POLO (celular do polo: PIN do aparelho + CPF + rosto, só dentro do raio do polo)
// Avaliacao do paciente pelo link publico da clinica (Clube).
router.get('/public/tv-panel', tvPanelController.publicPanel)
router.post('/public/checkin/face', checkinController.byFace)
router.post('/public/checkin/cpf', checkinController.byCpf)
router.post('/public/checkin/confirm', checkinController.confirm)
router.post('/public/checkin/enroll-check', checkinController.enrollCheck)
router.post('/public/checkin/enroll', checkinController.enrollSave)
router.get('/public/avaliacao/:token', clubController.publicSurvey)
router.post('/public/avaliacao/:token', clubController.publicSurveySubmit)
router.get('/public/ponto/:slug', hrTime.poloInfo)
router.post('/public/ponto/:slug/unlock', hrTime.poloUnlock)
router.post('/public/ponto/:slug/cpf-check', poloAuth, hrTime.poloCpfCheck)
router.post('/public/ponto/:slug/calibrate', poloAuth, hrTime.poloCalibrate)
router.post('/public/ponto/:slug/face-punch', poloAuth, hrTime.poloFacePunch)
router.post('/public/ponto/:slug/face-first-enroll', poloAuth, hrTime.poloFirstEnroll)

// ÁREA DO COLABORADOR (CPF + senha individual)
router.post('/public/colaborador/login', hrTime.portalLogin)
router.get('/public/colaborador/hoje', portalAuth, hrTime.portalToday)
router.get('/public/colaborador/mes', portalAuth, hrTime.portalMonth)
router.get('/public/colaborador/justificativas', portalAuth, hrTime.portalRequests)

// PUBLIC BOOKING
router.get('/public/booking/:clinicId', publicBookingController.config)
router.get('/public/booking/:clinicId/availability', publicBookingController.availability)
router.post('/public/booking/:clinicId', publicBookingController.store)
router.get('/public/auto-booking/:clinicId', autoBookingController.info)
router.post('/public/auto-booking/:clinicId/first', autoBookingController.bookFirst)
router.get('/public/auto-booking/reschedule/:token', autoBookingController.rescheduleInfo)
router.post('/public/auto-booking/reschedule/:token', autoBookingController.rescheduleDo)
router.post('/public/patient-portal/:clinicId/login', autoBookingController.portalLogin)
router.get('/public/patient-portal/me', autoBookingController.portalView)
router.post('/public/patient-portal/reschedule', autoBookingController.portalReschedule)

// ======================
// MIDDLEWARES
// ======================

router.use(authMiddleware)
router.get('/account/setup', quickSignupController.setupStatus)
router.post('/account/setup', quickSignupController.completeSetup)
router.use(tenantMiddleware)
router.use(prospectAdminRouter)

// Clinical modules integrated by Chat 8. Authentication and tenant context are already resolved above.
router.use(clinicalRecordRoutes)
router.use(dentalChartRoutes)
router.use('/specialty-clinical', specialtyClinicalRoutes)
router.use(specializedClinicalRoutes)

router.get('/reports/:key', requirePermission('dashboard.view'), reportController5787.report)

// Operational alert resolution / Homologação 5787
router.get('/operational-alert-resolutions', requirePermission('dashboard.view'), operationalAlertResolutionController.index)
router.post('/operational-alert-resolutions/dismiss', requirePermission('dashboard.view'), operationalAlertResolutionController.dismiss)
router.get('/financial-alert-resolutions', requirePermission('finance.view'), financialAlertResolutionController.listResolutionStates)
router.post('/financial-alert-resolutions/in-progress', requirePermission('finance.edit'), financialAlertResolutionController.markInProgress)
router.post('/financial-alert-resolutions/resolve', requirePermission('finance.edit'), financialAlertResolutionController.resolveFromOperation)

// ======================
// CORE / ACCESS / SETTINGS / AUDIT
// ======================

router.get('/permissions', requirePermission('users.manage'), accessController.catalog)
router.get('/access-profiles', requirePermission('users.view'), accessController.profiles)
router.put('/access-profiles/:id/permissions', requirePermission('users.manage'), accessController.setProfilePermissions)
router.get('/users-access', requirePermission('users.view'), accessController.usersAccess)
router.post('/users-access', requirePermission('users.manage'), accessController.createAccess)
router.post('/access-profiles/bootstrap', requirePermission('users.manage'), accessController.bootstrapProfiles)
router.get('/me/permissions', accessController.myPermissions)
router.get('/me/menu-access', accessController.myMenuAccess)
router.get('/feature-trial', featureTrialController.status)
router.post('/feature-trial/answer', featureTrialController.reply)
router.get('/split', splitModeController.show)
router.put('/split', requirePermission('users.manage'), splitModeController.save)
router.get('/procedure-durations', requirePermission('agenda.view'), procedureDurationController.show)
router.put('/procedure-durations', requirePermission('agenda.edit'), procedureDurationController.save)
router.get('/team-members', requirePermission('agenda.view'), teamController.index)
router.post('/team-members', requirePermission('agenda.edit'), teamController.store)
router.put('/team-member/:id', requirePermission('agenda.edit'), teamController.update)
router.delete('/team-member/:id', requirePermission('agenda.edit'), teamController.remove)
router.get('/pending-alerts', requirePermission('dashboard.view'), pendingAlertController.show)
router.get('/manager/access', managerResetController.access)
router.post('/manager/reset-link', managerResetController.link)
// Clube da clinica: campanha da equipe, cashback e avaliacoes. Valores em reais so para o gestor (settings.edit).
router.get('/club/options', requirePermission('dashboard.view'), clubController.options)
router.get('/club/panel', requirePermission('dashboard.view'), clubController.panel)
router.get('/club/report', requirePermission('settings.edit'), clubController.report)
router.get('/club/settings', requirePermission('settings.edit'), clubController.getSettings)
router.put('/club/settings', requirePermission('settings.edit'), clubController.saveSettings)
router.get('/club/origin/:patientId', requirePermission('patients.view'), clubController.getOrigin)
router.put('/club/origin/:patientId', requirePermission('patients.edit'), clubController.setOrigin)
router.get('/club/sales', requirePermission('dashboard.view'), clubController.listSales)
router.post('/club/sales', requirePermission('patients.view'), clubController.createSale)
router.post('/club/sales/:id/confirm', requirePermission('finance.edit'), clubController.confirmSale)
router.post('/club/sales/:id/cancel', requirePermission('settings.edit'), clubController.cancelSale)
router.get('/club/cashback/members', requirePermission('patients.view'), clubController.members)
router.post('/club/cashback/members', requirePermission('patients.edit'), clubController.addMember)
router.get('/club/cashback/:patientId', requirePermission('patients.view'), clubController.statement)
router.post('/club/cashback/use', requirePermission('finance.edit'), clubController.useCashback)
router.post('/club/cashback/transfer', requirePermission('patients.edit'), clubController.transfer)
router.get('/club/evaluation/week', requirePermission('dashboard.view'), clubController.myWeek)
router.post('/club/evaluation', requirePermission('dashboard.view'), clubController.submitEvaluation)
router.get('/club/evaluation/results', requirePermission('settings.edit'), clubController.evaluations)
router.get('/club/surveys', requirePermission('settings.edit'), clubController.surveys)
router.get('/due-reminders', requirePermission('dashboard.view'), dueRemindersController.overview)
router.get('/agenda/finance-checks', requirePermission('agenda.view'), financeCheckController.index)
router.get('/reception-alerts', requirePermission('agenda.view'), receptionAlertController.list)
router.get('/patients/:id/reception-alerts', requirePermission('agenda.view'), receptionAlertController.forPatient)
router.post('/patients/:id/reception-alerts', requirePermission('agenda.edit'), receptionAlertController.create)
router.put('/reception-alerts/:id/resolve', requirePermission('agenda.edit'), receptionAlertController.resolve)
router.get('/pricing', requirePermission('finance.view'), pricingController.overview)
router.post('/pricing/budgets', requirePermission('finance.create'), pricingController.createBudget)
router.post('/pricing/plan', requirePermission('finance.view'), pricingController.planPreview)
router.post('/pricing/plan/save', requirePermission('finance.create'), pricingController.planSave)
router.post('/pricing/plan/:id/choose', requirePermission('finance.create'), pricingController.planChoose)
router.get('/inbound-bills', requirePermission('finance.payables'), salesEngineController.inboundList)
router.get('/inbound-bills/settings', requirePermission('finance.payables'), salesEngineController.inboundSettings)
router.put('/inbound-bills/settings', requirePermission('settings.edit'), salesEngineController.inboundSave)
router.post('/inbound-bills/:id/approve', requirePermission('finance.payables'), salesEngineController.inboundApprove)
router.post('/inbound-bills/:id/discard', requirePermission('finance.payables'), salesEngineController.inboundDiscard)
// Mercado CompletoDonto (23/12/2026): classificados de consultório e banco de empregos, por assinatura
router.get('/market/overview', marketController.overview)
router.post('/market/checkout', marketController.checkout)
router.get('/market/listings', marketController.listings)
router.get('/market/listings/mine', marketController.myListings)
router.post('/market/listings', marketController.createListing)
router.post('/market/listings/:id/contact', marketController.listingContact)
router.put('/market/listings/:id/status', marketController.listingStatus)
router.get('/market/jobs/profile', marketController.myProfile)
router.put('/market/jobs/profile', marketController.saveProfile)
router.get('/market/jobs/available', marketController.available)
router.post('/market/report', marketController.report)
router.get('/market/jobs/openings', marketController.openings)
router.post('/market/jobs/openings', marketController.createOpening)
router.post('/market/jobs/openings/:id/apply', marketController.applyOpening)
// Rede acadêmica
router.get('/social/me', socialController.me)
router.put('/social/me', socialController.saveMe)
router.get('/social/search', socialController.search)
router.get('/social/counters', socialController.counters)
router.get('/social/invites', socialController.pending)
router.post('/social/invite/:id', socialController.invite)
router.post('/social/invites/:id/accept', socialController.accept)
router.post('/social/invites/:id/decline', socialController.decline)
router.get('/social/friends', socialController.friends)
router.delete('/social/friends/:id', socialController.removeFriend)
router.get('/social/blocked', socialController.blocked)
router.post('/social/block/:id', socialController.block)
router.delete('/social/block/:id', socialController.unblock)
router.get('/social/feed', socialController.feed)
router.post('/social/posts', socialController.createPost)
router.delete('/social/posts/:id', socialController.deletePost)
router.post('/social/posts/:id/like', socialController.like)
router.get('/social/posts/:id/comments', socialController.comments)
router.post('/social/posts/:id/comments', socialController.addComment)
router.get('/social/chats', socialController.conversations)
router.get('/social/chats/:id', socialController.thread)
router.post('/social/chats/:id', socialController.send)
router.get('/growth', requirePermission('finance.view'), salesEngineController.growth)
router.put('/growth/settings', requirePermission('settings.edit'), salesEngineController.saveGrowthSettings)
router.post('/growth/send', requirePermission('settings.edit'), salesEngineController.sendGrowthNow)
router.get('/budget-followup/whatsapp', requirePermission('finance.view'), salesEngineController.whatsappList)
router.post('/budget-followup/whatsapp-sent', requirePermission('finance.view'), salesEngineController.whatsappDone)
router.post('/budget-followup/run', requirePermission('settings.edit'), salesEngineController.followRunNow)
router.post('/budget-followup/stop', requirePermission('finance.view'), salesEngineController.followStop)
router.get('/daily-routine', requirePermission('agenda.view'), salesEngineController.routine)
router.post('/daily-routine/send', requirePermission('settings.edit'), salesEngineController.routineSend)
router.post('/pricing/simulate', requirePermission('finance.view'), pricingController.simulate)
router.post('/pricing/quotes', requirePermission('finance.view'), pricingController.saveQuote)
router.get('/pricing/quotes', requirePermission('finance.view'), pricingController.listQuotes)
router.post('/pricing/seed', requirePermission('settings.edit'), pricingController.seed)
router.post('/pricing/procedures', requirePermission('settings.edit'), pricingController.createProcedure)
router.put('/pricing/procedures/:id', requirePermission('settings.edit'), pricingController.updateProcedure)
router.post('/pricing/adjust', requirePermission('settings.edit'), pricingController.adjust)
router.put('/pricing/settings', requirePermission('settings.edit'), pricingController.saveSettings)
router.get('/pricing/history', requirePermission('settings.edit'), pricingController.history)
router.get('/offsmart', requirePermission('agenda.view'), offsmartController.overview)
router.get('/greeting-2027', requirePermission('settings.edit'), greetingController.overview)
router.post('/greeting-2027/email', requirePermission('settings.edit'), greetingController.sendEmails)
router.get('/greeting-2027/whatsapp.xlsx', requirePermission('settings.edit'), greetingController.whatsappXlsx)
router.put('/offsmart/settings', requirePermission('settings.edit'), offsmartController.updateSettings)
router.post('/offsmart/blast', requirePermission('settings.edit'), offsmartController.blast)
router.get('/offsmart/vouchers', requirePermission('agenda.view'), offsmartController.vouchers)
router.get('/offsmart/whatsapp', requirePermission('agenda.view'), offsmartController.whatsappList)
router.get('/offsmart/whatsapp.xlsx', requirePermission('agenda.view'), offsmartController.whatsappXlsx)
router.post('/offsmart/vouchers/:id/whatsapp-sent', requirePermission('agenda.edit'), offsmartController.markWhatsappSent)
router.post('/offsmart/vouchers/:id/redeem', requirePermission('agenda.edit'), offsmartController.redeem)
router.post('/offsmart/opt-out/:patientId', requirePermission('agenda.edit'), offsmartController.optOut)
router.get('/patients/:id/offsmart', requirePermission('agenda.view'), offsmartController.forPatient)
router.get('/operations/summary', requirePermission('dashboard.view'), operationsController.summary)
router.get('/due-reminders/settings', requirePermission('settings.view'), dueRemindersController.settings)
router.put('/due-reminders/settings', requirePermission('settings.edit'), dueRemindersController.saveSettingsHandler)
router.post('/due-reminders/custom', requirePermission('settings.edit'), dueRemindersController.create)
router.put('/due-reminders/custom/:id', requirePermission('settings.edit'), dueRemindersController.update)
router.post('/due-reminders/custom/:id/done', requirePermission('settings.edit'), dueRemindersController.done)
router.put('/pending-alerts/settings', requirePermission('settings.edit'), pendingAlertController.updateSettings)
router.get('/patients/:id/next-procedure', requirePermission('agenda.view'), nextProcedureController.hint)
router.get('/patients/:id/financial-hold', requirePermission('agenda.view'), financialHoldController.patientHold)
router.get('/financial-hold/settings', requirePermission('agenda.view'), financialHoldController.settings)
router.put('/financial-hold/settings', requirePermission('finance.approve'), financialHoldController.updateSettings)
router.get('/face/status/:patientId', requirePermission('patients.view'), face.status)
router.post('/face/enroll', requirePermission('patients.edit'), face.enroll)
router.delete('/face/:patientId', requirePermission('patients.edit'), face.remove)
router.post('/face/identify', requirePermission('agenda.edit'), face.identify)
router.get('/stock-partners/status', requirePermission('sales.view'), stockPartners.clinicStatus)
router.put('/stock-partners/authorize', requirePermission('settings.edit'), stockPartners.authorize)
router.get('/platform/stock-partners', requireWmundiStaff, stockPartners.listPartners)
router.post('/platform/stock-partners', requireWmundiStaff, stockPartners.createPartner)
router.put('/platform/stock-partners/:id', requireWmundiStaff, stockPartners.updatePartner)
router.get('/security/sessions', authMiddleware, security.list)
router.post('/security/sessions/revoke-others', authMiddleware, security.revokeOthers)
router.post('/security/sessions/:id/revoke', authMiddleware, security.revoke)
router.get('/finance/daily-close', requirePermission('finance.view'), dailyCash.report)
router.put('/finance/daily-close/settings', requirePermission('finance.edit'), dailyCash.updateSettings)
router.post('/finance/daily-close/send', requirePermission('finance.view'), dailyCash.sendNow)
router.get('/condo-split', requirePermission('finance.view'), condoSplit.show)
router.put('/condo-split', requirePermission('finance.edit'), condoSplit.save)
router.get('/followup/unscheduled', requirePermission('patients.view'), followUp.unscheduled)
router.get('/followup/settings', requirePermission('settings.view'), followUp.show)
router.put('/followup/settings', requirePermission('settings.edit'), followUp.update)
router.post('/followup/send-now', requirePermission('settings.edit'), followUp.sendNow)
router.get('/absence-recall', requirePermission('agenda.view'), absenceRecallController.show)
router.get('/absence-recall/list', requirePermission('agenda.view'), absenceRecallController.list)
router.get('/absence-recall/today', requirePermission('agenda.view'), absenceRecallController.today)
router.put('/absence-recall/settings', requirePermission('agenda.edit'), absenceRecallController.updateSettings)
router.post('/absence-recall/run', requirePermission('agenda.edit'), absenceRecallController.run)
router.post('/pending-alerts/resolve-lab', requirePermission('dashboard.view'), pendingAlertController.resolveLabDelivery)
router.post('/pending-alerts/unplanned/resolve', requirePermission('dashboard.view'), pendingAlertController.resolveUnplanned)
router.post('/pending-alerts/unplanned/authorize-notice', requirePermission('dashboard.view'), pendingAlertController.authorizeUnplannedNotice)
router.post('/pending-alerts/justify', requirePermission('dashboard.view'), pendingAlertController.justify)
router.post('/pending-alerts/unlock', requirePermission('dashboard.view'), pendingAlertController.unlock)
router.post('/pending-alerts/unlock-user', requirePermission('settings.edit'), pendingAlertController.unlockUser)
router.post('/users/:userId/access-profiles', requirePermission('users.manage'), accessController.assignProfile)
router.delete('/users/:userId/access-profiles/:profileId', requirePermission('users.manage'), accessController.removeProfile)

router.get('/settings/clinic', requirePermission('settings.view'), settingsController.show)
router.put('/settings/clinic', requirePermission('settings.edit'), settingsController.update)
router.get('/settings/brand-kit', requirePermission('agenda.view'), settingsController.brandKitShow)
router.put('/settings/brand-kit', requirePermission('settings.edit'), settingsController.brandKitUpdate)

router.get('/audit-logs', requirePermission('audit.view'), auditController.index)

// ======================
// USERS
// ======================

router.get('/users', requirePermission('users.view'), userController.index)
router.get('/user/:id', requirePermission('users.view'), userController.show)
router.post('/users', requirePermission('users.manage'), userController.store)
router.put('/user/:id', requirePermission('users.manage'), userController.update)
router.delete('/user/:id', requirePermission('users.manage'), userController.remove)

// ======================
// CLINICS
// ======================

router.get('/clinics', requirePermission('settings.view'), clinicController.index)
router.get('/clinic/:id', requirePermission('settings.view'), clinicController.show)
router.post('/clinics', requirePermission('settings.edit'), clinicController.store)
router.put('/clinic/:id', requirePermission('settings.edit'), clinicController.update)
router.delete('/clinic/:id', requirePermission('settings.edit'), clinicController.remove)

// ======================
// DOCTORS
// ======================

router.get('/doctors', requirePermission('agenda.view'), doctorController.index)
router.get('/doctor/:id', requirePermission('agenda.view'), doctorController.show)
router.post('/doctors', requirePermission('settings.edit'), doctorController.store)
router.put('/doctor/:id', requirePermission('settings.edit'), doctorController.update)
router.delete('/doctor/:id', requirePermission('settings.edit'), doctorController.remove)
router.get('/doctor/:id/documents', requirePermission('settings.edit'), doctorController.documents)
router.post('/doctor/:id/documents', requirePermission('settings.edit'), doctorController.addDocument)
router.delete('/doctor/:id/documents/:documentId', requirePermission('settings.edit'), doctorController.removeDocument)

// ======================
// PATIENTS
// ======================

router.get('/patients', requirePermission('patients.view'), patientController.index)
router.get('/patient/:id', requirePermission('patients.view'), patientController.show)
router.post('/patients', requirePermission('patients.create'), patientController.store)
router.post('/patients/bulk-import', requirePermission('settings.edit'), patientController.bulkImport)
router.post('/import/appointments', requirePermission('settings.edit'), importController.importAppointments)
router.post('/import/financial', requirePermission('settings.edit'), importController.importFinancial)
router.put('/patient/:id', requirePermission('patients.edit'), patientController.update)
router.delete('/patient/:id', requirePermission('patients.edit'), patientController.remove)

// CLINICAL RECORD / ODONTOGRAM / TREATMENT PLAN
router.get('/patients/:patientId/clinical', requirePermission('clinical.view'), clinicalController.patientClinical)
router.post('/patients/:patientId/odontogram', requirePermission('clinical.edit'), clinicalController.upsertOdontogramMark)
router.post('/evolutions/:id/signature', requirePermission('clinical.edit'), evolutionSignatureController.sign)
router.get('/patients/:patientId/evolution-signatures', requirePermission('clinical.view'), evolutionSignatureController.list)
router.post('/patients/:patientId/evolutions', requirePermission('clinical.edit'), clinicalController.createEvolution)
router.get('/patients/:patientId/treatment-plan', requirePermission('clinical.view'), clinicalController.treatmentPlan)

// TREATMENT PLAN V2 — reconstructed Chat 3
router.get('/patients/:patientId/treatment-plan-v2', requirePermission('clinical.view'), treatmentPlanController.index)
router.post('/patients/:patientId/treatment-plan-v2/items', requirePermission('clinical.edit'), treatmentPlanController.createItem)
router.put('/treatment-plan-v2/items/:id', requirePermission('clinical.edit'), treatmentPlanController.updateItem)
router.post('/patients/:patientId/treatment-plan-v2/import-odontogram', requirePermission('clinical.edit'), treatmentPlanController.importOdontogram)
router.get('/patients/:patientId/treatment-plan-v2/revisions', requirePermission('clinical.view'), treatmentPlanController.revisions)

// CLINICAL DOCUMENTS — Chat 4
router.get('/clinical-document-templates', requirePermission('clinical.view'), clinicalDocumentController.listTemplates)
router.post('/clinical-document-templates', requirePermission('clinical.edit'), clinicalDocumentController.createTemplate)
router.put('/clinical-document-templates/:id', requirePermission('clinical.edit'), clinicalDocumentController.updateTemplate)
router.get('/clinical-documents', requirePermission('clinical.view'), clinicalDocumentController.listDocuments)
router.post('/clinical-documents', requirePermission('clinical.edit'), clinicalDocumentController.createDocument)
router.put('/clinical-documents/:id', requirePermission('clinical.edit'), clinicalDocumentController.reviseDocument)
router.post('/clinical-documents/:id/issue', requirePermission('clinical.edit'), clinicalDocumentController.issueDocument)
router.post('/clinical-documents/:id/cancel', requirePermission('clinical.edit'), clinicalDocumentController.cancelDocument)
router.get('/clinical-documents/:id/history', requirePermission('clinical.view'), clinicalDocumentController.documentHistory)
router.post('/clinical-documents/:id/signature', requirePermission('clinical.edit'), clinicalDocumentController.requestSignature)

// CLINICAL FILES / EXAMS — Chat 5
router.get('/clinical-files/scan-folders', requirePermission('clinical.view'), clinicalFileController.scanFolders)
router.get('/clinical-files/categories', requirePermission('clinical.view'), clinicalFileController.categories)
router.post('/clinical-files/categories', requirePermission('clinical.edit'), clinicalFileController.createCategory)
router.get('/patients/:patientId/clinical-files', requirePermission('clinical.view'), clinicalFileController.index)
router.post('/patients/:patientId/clinical-files/upload-intent', requirePermission('clinical.edit'), clinicalFileController.uploadIntent)
router.post('/clinical-files/:id/complete', requirePermission('clinical.edit'), clinicalFileController.completeUpload)
router.patch('/clinical-files/:id', requirePermission('clinical.edit'), clinicalFileController.update)
router.get('/clinical-files/:id/access', requirePermission('clinical.view'), clinicalFileController.access)
router.get('/clinical-files/:id/design-handoff', requirePermission('design.view'), clinicalFileController.designHandoff)
router.delete('/clinical-files/:id', requirePermission('clinical.edit'), clinicalFileController.remove)

// ======================
// LABORATORY / COMPLETODONTO DESIGN
// ======================

router.get('/lab-orders', requirePermission('laboratory.view'), labOrderController.list)
router.post('/lab-orders/upsert', requirePermission('laboratory.create'), labOrderController.upsert)
router.post('/lab-orders/bulk', requirePermission('laboratory.create'), labOrderController.bulk)
router.post('/lab-orders/:localId/delivery-code', requirePermission('laboratory.view'), labOrderController.deliveryCode)
router.post('/lab-orders/:localId/deliver', requirePermission('laboratory.edit'), labOrderController.deliver)
router.delete('/lab-orders/:localId', requirePermission('laboratory.edit'), labOrderController.remove)
router.post('/lab-orders/:localId/restore', requirePermission('laboratory.edit'), labOrderController.restore)
router.get('/lab-service-orders', requirePermission('laboratory.view'), labServiceOrderController.list)
router.post('/lab-service-orders', requirePermission('laboratory.create'), labServiceOrderController.create)
router.get('/lab-service-orders/pending-receipt', requirePermission('laboratory.receive'), labServiceOrderController.pendingReceipt)
router.post('/lab-service-orders/:id/receipt', requirePermission('laboratory.receive'), labServiceOrderController.receipt)
router.post('/lab-service-orders/:id/errors', requirePermission('laboratory.edit'), labServiceOrderController.reportError)
router.post('/lab-service-orders/:id/errors/:errorId/resolve', requirePermission('laboratory.edit'), labServiceOrderController.resolveError)
router.post('/lab-service-orders/:id/deliver', requirePermission('laboratory.edit'), labServiceOrderController.deliver)
router.post('/lab-service-orders/:id/progress', requirePermission('laboratory.edit'), labServiceOrderController.updateProgress)
router.post('/lab-service-orders/:id/cancel', requirePermission('laboratory.edit'), labServiceOrderController.cancelOrder)
router.get('/lab-notifications', requirePermission('laboratory.view'), labNotificationController.list)
router.post('/lab-notifications/schedule', requirePermission('laboratory.create'), labNotificationController.schedule)
router.post('/lab-notifications/cancel', requirePermission('laboratory.edit'), labNotificationController.cancel)
router.get('/laboratory-works', requirePermission('laboratory.view'), laboratoryController.index)
router.post('/laboratory-works', requirePermission('laboratory.create'), laboratoryController.store)
router.put('/laboratory-works/:id', requirePermission('laboratory.edit'), laboratoryController.update)
router.post('/laboratory-works/:id/design', requirePermission('design.edit'), laboratoryController.openDesign)
router.get('/design-cases', requirePermission('design.view'), designController.index)
router.put('/design-cases/:id', requirePermission('design.edit'), designController.update)

// ======================
// APPOINTMENTS
// ======================

router.get('/public-booking-settings', requirePermission('agenda.view'), publicBookingController.settings)
router.put('/public-booking-settings', requirePermission('agenda.edit'), publicBookingController.saveSettings)
router.get('/auto-booking-settings', requirePermission('agenda.view'), autoBookingController.getSettings)
router.put('/auto-booking-settings', requirePermission('agenda.edit'), autoBookingController.putSettings)
router.get('/auto-campaigns', requirePermission('marketing.view'), autoCampaignController.list)
router.put('/auto-campaigns', requirePermission('marketing.send'), autoCampaignController.save)
router.post('/auto-campaigns/:id/preview', requirePermission('marketing.view'), autoCampaignController.preview)
router.get('/appointments/availability', requirePermission('agenda.view'), appointmentController.availability)
router.get('/appointments', requirePermission('agenda.view'), appointmentController.index)
router.get('/appointment/:id', requirePermission('agenda.view'), appointmentController.show)
router.post('/appointments', requirePermission('agenda.create'), appointmentController.store)
router.put('/appointment/:id', requirePermission('agenda.edit'), appointmentController.update)
router.get('/appointments/reminder-channels', requirePermission('marketing.view'), appointmentController.getReminderChannels)
router.put('/appointments/reminder-channels', requirePermission('marketing.send'), appointmentController.saveReminderChannels)
router.get('/vault/status', requirePermission('finance.approve'), vault.status)
router.post('/vault/setup/request', requirePermission('finance.approve'), vault.setupRequest)
router.post('/vault/setup/confirm', requirePermission('finance.approve'), vault.setupConfirm)
router.post('/vault/unlock', requirePermission('finance.approve'), vault.unlock)
router.get('/vault/balance', requirePermission('finance.approve'), vault.requireVault, vault.balance)
router.get('/vault/destinations', requirePermission('finance.approve'), vault.requireVault, vault.listDestinations)
router.post('/vault/destinations/request', requirePermission('finance.approve'), vault.requireVault, vault.destinationRequest)
router.post('/vault/destinations/confirm', requirePermission('finance.approve'), vault.requireVault, vault.destinationConfirm)
router.delete('/vault/destinations/:id', requirePermission('finance.approve'), vault.requireVault, vault.destinationRemove)
router.post('/vault/transfers/request', requirePermission('finance.approve'), vault.requireVault, vault.transferRequest)
router.post('/vault/transfers/confirm', requirePermission('finance.approve'), vault.requireVault, vault.transferConfirm)
router.get('/vault/transfers', requirePermission('finance.approve'), vault.requireVault, vault.listTransfers)
router.post('/tv-panel/link', requirePermission('agenda.edit'), tvPanelController.createLink)
router.delete('/tv-panel/link', requirePermission('agenda.edit'), tvPanelController.revokeLinks)
router.put('/appointment/:id/flow', requirePermission('agenda.edit'), appointmentController.flowAction)
router.delete('/appointment/:id', requirePermission('agenda.cancel'), appointmentController.remove)

// ======================
// SMART SCHEDULING / AGENDA INTELIGENTE
// ======================

router.get('/smart-scheduling/config', requirePermission('agenda.view'), smartSchedulingController.config)
router.post('/smart-scheduling/bootstrap', requirePermission('agenda.edit'), smartSchedulingController.bootstrap)
router.put('/smart-scheduling/policy', requirePermission('agenda.edit'), smartSchedulingController.updatePolicy)
router.put('/smart-scheduling/procedure-rules/:procedureKey', requirePermission('agenda.edit'), smartSchedulingController.upsertProcedureRule)
router.put('/smart-scheduling/laboratory-rules', requirePermission('agenda.edit'), smartSchedulingController.upsertLaboratoryRule)
router.get('/patients/:patientId/scheduling-preference', requirePermission('agenda.view'), smartSchedulingController.patientPreference)
router.put('/patients/:patientId/scheduling-preference', requirePermission('agenda.edit'), smartSchedulingController.updatePatientPreference)
router.post('/smart-scheduling/suggest', requirePermission('agenda.create'), smartSchedulingController.suggest)
router.get('/smart-scheduling/decisions', requirePermission('agenda.view'), smartSchedulingController.decisions)
router.post('/smart-scheduling/decisions/:id/accept', requirePermission('agenda.edit'), smartSchedulingController.acceptDecision)
router.post('/smart-scheduling/decisions/:id/override', requirePermission('agenda.edit'), smartSchedulingController.overrideDecision)
// ======================
// SCHEDULES
// ======================

router.get('/academic/courses', requirePermission('documents.view'), academicController.courses)
router.get('/academic/course-seller', requirePermission('documents.view'), academicController.courseSeller)
router.put('/academic/course-seller', requirePermission('documents.edit'), academicController.saveCourseSeller)
router.post('/academic/courses', requirePermission('documents.edit'), academicController.saveCourse)
router.put('/academic/courses/:id', requirePermission('documents.edit'), academicController.saveCourse)
router.get('/academic/enrollments', requirePermission('documents.view'), academicController.enrollments)
router.post('/academic/enrollments', requirePermission('documents.edit'), academicController.createEnrollment)
router.put('/academic/enrollments/:id', requirePermission('documents.edit'), academicController.updateStudent)
router.get('/academic/enrollments/:id/docs', requirePermission('documents.view'), academicController.listDocs)
router.post('/academic/enrollments/:id/docs', requirePermission('documents.edit'), academicController.addDoc)
router.get('/academic/enrollments/:id/docs/:docId', requirePermission('documents.view'), academicController.getDoc)
router.delete('/academic/enrollments/:id/docs/:docId', requirePermission('documents.edit'), academicController.deleteDoc)
router.post('/academic/enrollments/:id/cancel', requirePermission('documents.edit'), academicController.cancelEnrollment)
router.post('/academic/enrollments/:id/installments/:instId/settle', requirePermission('finance.approve'), academicController.settleInstallment)
router.get('/public/email/unsubscribe', emailMarketingController.unsubscribePage)
router.post('/public/email/unsubscribe', emailMarketingController.unsubscribeConfirm)
router.get('/email-marketing/campaigns', requirePermission('marketing.view'), emailMarketingController.list)
router.post('/email-marketing/campaigns', requirePermission('marketing.send'), emailMarketingController.create)
router.post('/email-marketing/audience', requirePermission('marketing.view'), emailMarketingController.audience)
router.get('/email-marketing/campaigns/:id', requirePermission('marketing.view'), emailMarketingController.show)
router.put('/email-marketing/campaigns/:id', requirePermission('marketing.send'), emailMarketingController.update)
router.delete('/email-marketing/campaigns/:id', requirePermission('marketing.send'), emailMarketingController.remove)
router.post('/email-marketing/campaigns/:id/test', requirePermission('marketing.send'), emailMarketingController.test)
router.post('/email-marketing/campaigns/:id/start', requirePermission('marketing.send'), emailMarketingController.start)
router.post('/email-marketing/campaigns/:id/pause', requirePermission('marketing.send'), emailMarketingController.pause)
router.post('/email-marketing/campaigns/:id/resume', requirePermission('marketing.send'), emailMarketingController.resume)
router.post('/email-marketing/campaigns/:id/cancel', requirePermission('marketing.send'), emailMarketingController.cancel)
router.get('/email-marketing/optouts', requirePermission('marketing.view'), emailMarketingController.optouts)
router.post('/email-marketing/optouts', requirePermission('marketing.send'), emailMarketingController.addOptout)
router.delete('/email-marketing/optouts/:id', requirePermission('marketing.send'), emailMarketingController.removeOptout)
router.post('/patients/:patientId/renegotiations', requirePermission('finance.approve'), renegotiationController.create)
router.get('/patients/:patientId/renegotiations', requirePermission('finance.view'), renegotiationController.list)
router.get('/renegotiations/:id', requirePermission('finance.view'), renegotiationController.show)
router.post('/renegotiations/:id/signed', requirePermission('finance.approve'), renegotiationController.attachSigned)
router.get('/renegotiations/:id/signed', requirePermission('finance.view'), renegotiationController.getSigned)
router.delete('/renegotiations/:id/signed', requirePermission('finance.approve'), renegotiationController.removeSigned)
router.get('/renegotiations/:id/boletos', requirePermission('finance.approve'), renegotiationController.boletos)
router.post('/renegotiations/:id/boletos/retry', requirePermission('finance.approve'), renegotiationController.retryBoletos)
router.post('/academic/enrollments/:id/boletos', requirePermission('finance.approve'), academicController.boletos)
router.get('/schedules', requirePermission('agenda.view'), scheduleController.index)
router.get('/schedule/:id', requirePermission('agenda.view'), scheduleController.show)
router.post('/schedules', requirePermission('agenda.edit'), scheduleController.store)
router.put('/schedule/:id', requirePermission('agenda.edit'), scheduleController.update)
router.delete('/schedule/:id', requirePermission('agenda.edit'), scheduleController.remove)
router.get('/agenda-blocks', requirePermission('agenda.view'), scheduleController.blocks)
router.post('/agenda-blocks', requirePermission('agenda.edit'), scheduleController.createBlock)
router.delete('/agenda-blocks/:id', requirePermission('agenda.edit'), scheduleController.deleteBlock)
router.get('/agenda-recurring-breaks', requirePermission('agenda.view'), scheduleController.recurringBreaks)
router.post('/agenda-recurring-breaks', requirePermission('agenda.edit'), scheduleController.createRecurringBreak)
router.delete('/agenda-recurring-breaks/:id', requirePermission('agenda.edit'), scheduleController.deleteRecurringBreak)

// ======================
// BUDGETS
// ======================

router.get('/budgets', requirePermission('finance.view'), budgetController.index)
router.get('/budget/:id', requirePermission('finance.view'), budgetController.show)
router.post('/budgets', requirePermission('finance.create'), budgetController.store)
router.put('/budget/:id', requirePermission('finance.edit'), budgetController.update)
router.post('/budget/:id/approve', requirePermission('finance.approve'), budgetController.approve)
router.put('/budget/:id/due-dates', requirePermission('finance.approve'), budgetController.updateDueDates)
router.post('/budget/:id/boletos', requirePermission('finance.approve'), budgetController.issueBoletos)
router.post('/budget/:id/send-email', requirePermission('finance.view'), budgetController.sendByEmail)
router.delete('/budget/:id', requirePermission('finance.approve'), budgetController.remove)
router.delete('/budget/:id/permanent', requirePermission('finance.approve'), budgetController.destroy)

// ======================
// PAYMENTS
// ======================

router.get('/payments', requirePermission('finance.view'), paymentController.index)
router.get('/payment/:id', requirePermission('finance.view'), paymentController.show)
router.post('/payments', requirePermission('finance.create'), paymentController.store)
router.put('/payment/:id', requirePermission('finance.edit'), paymentController.update)
router.post('/payment/:id/settle', requirePermission('finance.approve'), paymentController.settle)
router.delete('/payment/:id', requirePermission('finance.approve'), paymentController.remove)

router.get('/financial-entries', requirePermission('finance.view'), financialController.index)
router.post('/financial-entries', requirePermission('finance.create'), financialController.store)
router.put('/financial-entries/:id', requirePermission('finance.edit'), financialController.update)
router.get('/financial-entries/:id/charge-customer', requirePermission('finance.view'), chargeController.customerData)
router.get('/receivable-charges/readiness', requirePermission('finance.view'), chargeController.readiness)
router.get('/receivable-charges', requirePermission('finance.view'), chargeController.listCharges)
router.post('/receivable-charges/:id/send-email', requirePermission('finance.create'), chargeController.sendEmail)
router.post('/receivable-charges/:id/cancel', requirePermission('finance.approve'), chargeController.cancelCharge)
router.post('/financial-entries/:id/charge', requirePermission('finance.create'), chargeController.createForEntry)
router.get('/dunning', requirePermission('finance.approve'), dunningController.show)
router.get('/financial-entries/:id/contact-now', requirePermission('finance.edit'), dunningController.contactPreview)
router.post('/financial-entries/:id/contact-now', requirePermission('finance.edit'), dunningController.contactSend)
router.put('/dunning/settings', requirePermission('finance.approve'), dunningController.updateSettings)
router.post('/dunning/report', requirePermission('finance.approve'), dunningController.sendReport)
router.get('/dunning/patients/:patientId', requirePermission('finance.edit'), dunningController.patientState)
router.put('/dunning/patients/:patientId', requirePermission('finance.approve'), dunningController.setPatientState)
// Assinatura do paciente: mensalidade em Pix vira crédito; usar o crédito dá desconto.
router.get('/membership/plans', requirePermission('finance.view'), membershipController.plans)
router.post('/membership/plans', requirePermission('finance.approve'), membershipController.savePlan)
router.put('/membership/plans/:id', requirePermission('finance.approve'), membershipController.savePlan)
router.get('/membership/members', requirePermission('finance.view'), membershipController.members)
router.post('/membership/members', requirePermission('finance.create'), membershipController.subscribe)
router.post('/membership/members/:id/charge', requirePermission('finance.create'), membershipController.charge)
router.post('/membership/members/:id/send-pix', requirePermission('finance.create'), membershipController.sendPix)
router.get('/membership/members/:id/preview', requirePermission('finance.view'), membershipController.preview)
router.post('/membership/members/:id/use', requirePermission('finance.create'), membershipController.use)
router.post('/membership/members/:id/adjust', requirePermission('finance.approve'), membershipController.adjust)
router.put('/membership/members/:id/status', requirePermission('finance.approve'), membershipController.setStatus)
router.get('/membership/members/:id/ledger', requirePermission('finance.view'), membershipController.ledger)
router.post('/membership/invoices/:invoiceId/paid', requirePermission('finance.approve'), membershipController.markPaid)
router.get('/asaas/status', requirePermission('finance.approve'), asaasSetupController.status)
router.post('/asaas/connect', requirePermission('finance.approve'), asaasSetupController.connect)
router.get('/dashboard/numbers', dashboardNumbersController.numbers)
router.get('/dashboard/results', dashboardResultsController.results)
router.get('/payout-accounts', requirePermission('finance.view'), payoutController.accounts)
router.put('/payout-accounts/:doctorId', requirePermission('finance.approve'), payoutController.saveAccount)
router.get('/payouts', requirePermission('finance.view'), payoutController.statement)
router.post('/financial-entries/purge-cancelled', requirePermission('finance.approve'), financialController.purgeCancelled)
router.post('/financial-entries/:id/settlement-requests', requirePermission('finance.edit'), settlementController.create)
router.get('/settlement-requests', requirePermission('finance.view'), settlementController.list)
router.get('/settlement-requests/:id', requirePermission('finance.view'), settlementController.get)
router.post('/settlement-requests/:id/approve', requirePermission('finance.approve'), settlementController.approve)
router.post('/settlement-requests/:id/reject', requirePermission('finance.approve'), settlementController.reject)
router.post('/financial-entries/:id/settle', requirePermission('finance.approve'), financialController.settle)
router.put('/financial-entries/:id/destination', requirePermission('finance.edit'), financialController.setDestination)
router.delete('/financial-entries/:id', requirePermission('finance.approve'), financialController.remove)
router.get('/financial-entities', requirePermission('finance.view'), entityFinanceController.entities)
router.get('/financial-entity-forecast', requirePermission('finance.view'), entityFinanceController.forecast)
router.post('/financial-entity-transfer', requirePermission('finance.edit'), entityFinanceController.transfer)
router.get('/financial-dashboard', requirePermission('finance.view'), financialController.dashboard)
router.get('/financial-import-rules', requirePermission('finance.view'), financialController.importRules)
router.post('/financial-import-rules', requirePermission('finance.edit'), financialController.createImportRule)
router.get('/recurring-bills', requirePermission('finance.view'), financialPlanningController.listBills)
router.post('/recurring-bills', requirePermission('finance.create'), financialPlanningController.createBill)
router.put('/recurring-bills/:id', requirePermission('finance.edit'), financialPlanningController.updateBill)
router.post('/recurring-bills/:id/deactivate', requirePermission('finance.approve'), financialPlanningController.deactivateBill)
router.get('/financial-forecast', requirePermission('finance.view'), financialPlanningController.forecastView)
router.get('/financial-debtors', requirePermission('finance.view'), financialPlanningController.debtorsView)
router.get('/financial-reminders', requirePermission('finance.view'), financialPlanningController.remindersView)
router.get('/bank-connections', requirePermission('finance.view'), financialController.bankConnections)

router.get('/payment-providers', requirePermission('finance.view'), paymentProviderController.index)
router.put('/payment-providers/:provider', requirePermission('finance.approve'), paymentProviderController.upsert)
router.post('/payment-intents', requirePermission('finance.create'), paymentProviderController.createIntent)

// ======================
// HUMAN RESOURCES
// ======================

router.get('/appointment-markers', requirePermission('agenda.view'), appointmentMarkerController.list)
router.post('/appointment-markers', requirePermission('agenda.edit'), appointmentMarkerController.create)
router.put('/appointment-markers/:id', requirePermission('agenda.edit'), appointmentMarkerController.update)
router.post('/appointment-markers/links', requirePermission('agenda.view'), appointmentMarkerController.links)
router.put('/appointments/:id/markers', requirePermission('agenda.edit'), appointmentMarkerController.setForAppointment)
router.use('/hr', requireHrVault)
router.get('/hr/vault/status', requirePermission('hr.view'), hrTime.vaultStatus)
router.post('/hr/vault/setup', requirePermission('hr.view'), hrTime.vaultSetup)
router.post('/hr/vault/unlock', requirePermission('hr.view'), hrTime.vaultUnlock)
router.post('/hr/vault/reset/request', requirePermission('hr.view'), hrTime.vaultResetRequest)
router.post('/hr/vault/reset/confirm', requirePermission('hr.view'), hrTime.vaultResetConfirm)
router.get('/hr/workplaces', requirePermission('hr.view'), hrTime.workplaceList)
router.post('/hr/workplaces', requirePermission('hr.edit'), hrTime.workplaceSave)
router.put('/hr/workplaces/:id', requirePermission('hr.edit'), hrTime.workplaceSave)
router.put('/hr/workplaces/:id/calibration', requirePermission('hr.edit'), hrTime.workplaceCalibration)
router.put('/hr/workplaces/:id/pin', requirePermission('hr.edit'), hrTime.workplacePin)
router.get('/hr/dashboard', requirePermission('hr.view'), hrController.dashboard)
router.get('/hr/employees', requirePermission('hr.view'), hrController.employees)
router.post('/hr/employees', requirePermission('hr.create'), hrController.createEmployee)
router.put('/hr/employees/:id', requirePermission('hr.edit'), hrController.updateEmployee)
router.post('/hr/attendance', requirePermission('hr.edit'), hrController.createAttendance)
router.post('/hr/payroll-entries', requirePermission('hr.sensitive'), hrController.createPayrollEntry)
router.post('/hr/payroll-close', requirePermission('hr.sensitive'), hrController.closePayroll)
router.post('/hr/vacations', requirePermission('hr.edit'), hrController.createVacation)
router.post('/hr/documents', requirePermission('hr.sensitive'), hrController.createDocument)
router.post('/hr/disciplinary-actions', requirePermission('hr.sensitive'), hrController.createDiscipline)
router.delete('/hr/vacations/:id', requirePermission('hr.edit'), hrController.deleteVacation)
router.delete('/hr/documents/:id', requirePermission('hr.sensitive'), hrController.deleteDocument)
router.delete('/hr/disciplinary-actions/:id', requirePermission('hr.sensitive'), hrController.deleteDiscipline)
// Ponto eletrônico e justificativas: o funcionário só acessa os próprios dados (sem permissão de RH).
router.put('/hr/employees/:id/portal-password', requirePermission('hr.edit'), hrTime.portalSetPassword)
router.post('/hr/timeclock/face-punch', requirePermission('timeclock.view'), hrTime.facePunch)
router.post('/hr/timeclock/cpf-check', requirePermission('timeclock.view'), hrTime.cpfCheck)
router.post('/hr/timeclock/face-first-enroll', requirePermission('timeclock.view'), hrTime.faceFirstEnroll)
router.get('/hr/employees/:id/face', requirePermission('hr.view'), hrTime.faceStatus)
router.get('/hr/employees/:id/face-photo', requirePermission('hr.view'), hrTime.faceReference)
router.get('/hr/timeclock/punches/:id/photo', requirePermission('hr.view'), hrTime.punchPhoto)
router.post('/hr/employees/:id/face', requirePermission('hr.edit'), hrTime.faceEnroll)
router.delete('/hr/employees/:id/face', requirePermission('hr.edit'), hrTime.faceRemove)
router.get('/hr/me/today', hrTime.meToday)
router.post('/hr/me/punch', hrTime.mePunch)
router.get('/hr/me/month', hrTime.meMonth)
router.get('/hr/me/absence-requests', hrTime.meRequests)
router.get('/hr/me/absence-requests/:id', hrTime.meRequest)
router.post('/hr/me/absence-requests', hrTime.meCreateRequest)
// RH, administração e gestor.
router.get('/hr/timeclock/settings', requirePermission('hr.view'), hrTime.settingsGet)
router.put('/hr/timeclock/settings', requirePermission('hr.edit'), hrTime.settingsSave)
router.get('/hr/timeclock/day', requirePermission('hr.view'), hrTime.dayReport)
router.get('/hr/timesheet', requirePermission('hr.view'), hrTime.timesheet)
router.get('/hr/timesheet/:employeeId', requirePermission('hr.view'), hrTime.employeeMonth)
router.get('/hr/payroll-suggestions', requirePermission('hr.sensitive'), hrTime.suggestions)
router.get('/hr/absence-requests', requirePermission('hr.view'), hrTime.requests)
router.get('/hr/absence-requests/:id', requirePermission('hr.view'), hrTime.request)
router.post('/hr/absence-requests/:id/decide', requirePermission('hr.edit'), hrTime.decide)
router.get('/hr/attendance', requirePermission('hr.view'), hrTime.listAttendance)
router.get('/hr/payroll-entries', requirePermission('hr.sensitive'), hrTime.listPayrollEntries)
router.get('/hr/payroll-closings', requirePermission('hr.sensitive'), hrTime.listClosings)
router.get('/hr/vacations', requirePermission('hr.view'), hrTime.listVacations)
router.get('/hr/documents', requirePermission('hr.sensitive'), hrTime.listDocuments)
router.get('/hr/disciplinary-actions', requirePermission('hr.sensitive'), hrTime.listDiscipline)

// ======================
// REVAH / MARKETING / SALES
// ======================

router.get('/revah/campaigns', requirePermission('marketing.view'), revahController.campaigns)
router.post('/revah/campaigns', requirePermission('marketing.send'), revahController.createCampaign)
router.get('/revah/contacts', requirePermission('marketing.view'), revahController.contacts)
router.post('/revah/contacts', requirePermission('marketing.send'), revahController.createContact)
router.post('/revah/contacts/:id/opt-out', requirePermission('marketing.send'), revahController.optOut)
router.get('/revah/messages', requirePermission('marketing.view'), revahController.messages)
router.post('/revah/send', requirePermission('marketing.send'), revahController.send)
router.get('/revah/automations', requirePermission('marketing.view'), revahController.automations)
router.post('/revah/automations', requirePermission('marketing.send'), revahController.createAutomation)
router.get('/revah/conversations', requirePermission('marketing.view'), revahChatbotController.conversations)
router.get('/revah/conversations/:id', requirePermission('marketing.view'), revahChatbotController.conversation)
router.post('/revah/conversations', requirePermission('marketing.send'), revahChatbotController.createConversation)
router.post('/revah/conversations/:id/handoff', requirePermission('marketing.send'), revahChatbotController.handoff)
router.post('/revah/conversations/:id/messages', requirePermission('marketing.send'), revahChatbotController.sendMessage)
router.get('/sales/leads', requirePermission('sales.view'), salesController.leads)
router.post('/sales/leads', requirePermission('sales.edit'), salesController.createLead)
router.put('/sales/leads/:id', requirePermission('sales.edit'), salesController.updateLead)
router.get('/sales/leads/:id/journey', requirePermission('sales.view'), salesController.journey)
router.get('/sales/products', requirePermission('sales.view'), salesController.products)
router.get('/sales/critical-stock', requirePermission('sales.view'), salesController.criticalStock)
router.get('/stock/alerts', requirePermission('sales.view'), stockController.alerts)
router.get('/stock/rules', requirePermission('sales.view'), stockController.rules)
router.post('/stock/rules/import', requirePermission('sales.edit'), stockController.importRules)
router.delete('/stock/rules/:id', requirePermission('sales.edit'), stockController.removeRule)
router.get('/stock/:productId/history', requirePermission('sales.view'), stockController.history)
router.post('/stock/:productId/movement', requirePermission('sales.edit'), stockController.movement)
router.put('/sales/products', requirePermission('sales.edit'), salesController.upsertProduct)
router.get('/sales/store-config', requirePermission('sales.view'), salesController.storeConfig)
router.put('/sales/store-config', requirePermission('sales.edit'), salesController.updateStoreConfig)
router.get('/sales/affiliate-suppliers', requirePermission('sales.view'), salesController.affiliateSuppliers)
router.post('/sales/affiliate-suppliers', requirePermission('sales.edit'), salesController.createAffiliateSupplier)

// ======================
// SAAS PLATFORM / TENANT OPERATIONS
// ======================
router.get('/platform/units', requirePermission('settings.view'), platformController.units)
router.put('/platform/units', requirePermission('settings.edit'), platformController.upsertUnit)
router.get('/platform/feature-flags', requirePermission('settings.view'), platformController.featureFlags)
router.put('/platform/feature-flags/:key', requirePermission('settings.edit'), platformController.setFeatureFlag)
router.get('/platform/storage', requirePermission('settings.view'), platformController.storage)
router.get('/platform/readiness', requireWmundiStaff, platformReadinessController.readiness)
router.put('/platform/storage', requirePermission('settings.edit'), platformController.setStorage)
router.get('/revah/senders', requirePermission('marketing.view'), revahSenderController.index)
router.get('/ai/balance', requirePermission('dashboard.view'), aiController.balance)
router.get('/ai/statement', requirePermission('dashboard.view'), aiController.statement)
router.post('/ai/help', requirePermission('dashboard.view'), aiController.help)
router.post('/ai/run', requirePermission('dashboard.view'), aiController.run)
router.get('/credits/packages', requirePermission('dashboard.view'), platformBillingController.packages)
router.get('/credits/purchases', requirePermission('dashboard.view'), platformBillingController.purchases)
router.post('/credits/purchase', requirePermission('dashboard.view'), platformBillingController.purchase)
router.get('/finder/listing', requirePermission('settings.view'), finderController.mine)
router.put('/finder/listing', requirePermission('settings.edit'), finderController.save)
router.get('/finder/received', requirePermission('settings.view'), finderController.received)
router.get('/billing/subscription', subscriptionController.mine)
router.post('/billing/subscription/cancel', requirePermission('settings.edit'), subscriptionController.cancel)
router.post('/billing/subscription/reactivate', subscriptionController.reactivate)
router.post('/billing/subscription/card', subscriptionController.addCard)
router.put('/revah/senders', requirePermission('marketing.send'), revahSenderController.upsert)
router.post('/revah/senders/test', requirePermission('marketing.send'), revahSenderController.testSend)
router.get('/revah-bridge/status', requirePermission('marketing.view'), revahBridgeController.status)
router.post('/revah-bridge/sso', requirePermission('marketing.view'), revahBridgeController.sso)
router.post('/revah-bridge/sync', requirePermission('marketing.send'), revahBridgeController.syncNow)
router.post('/revah-bridge/bot', requirePermission('marketing.send'), revahBridgeController.syncBotNow)
router.post('/revah-bridge/license', requireWmundiStaff, revahBridgeController.license)
router.get('/lead-discovery/imports', requirePermission('sales.view'), leadDiscoveryController.imports)
router.post('/lead-discovery/imports', requirePermission('sales.edit'), leadDiscoveryController.createImport)

// ======================
// BACKOFFICE / CONTÁBIL / FISCAL
// ======================

router.get('/backoffice/dashboard', requirePermission('accounting.view'), backofficeController.dashboard)
router.get('/backoffice/dre', requirePermission('accounting.view'), backofficeController.dre)
router.get('/suppliers', requirePermission('accounting.view'), backofficeController.suppliers)
router.post('/suppliers', requirePermission('accounting.edit'), backofficeController.createSupplier)
router.get('/accounting/accounts', requirePermission('accounting.view'), backofficeController.accounts)
router.post('/accounting/accounts/bootstrap', requirePermission('accounting.edit'), backofficeController.bootstrapAccounts)
router.get('/accounting/cost-centers', requirePermission('accounting.view'), backofficeController.costCenters)
router.post('/accounting/cost-centers/bootstrap', requirePermission('accounting.edit'), backofficeController.bootstrapCostCenters)
router.get('/accounting/tax-obligations', requirePermission('accounting.view'), backofficeController.taxObligations)
router.post('/accounting/tax-obligations', requirePermission('accounting.edit'), backofficeController.createTaxObligation)
router.post('/accounting/tax-obligations/:id/approve', requirePermission('accounting.approve'), backofficeController.approveTaxObligation)
router.get('/accounting/accountant-access', requirePermission('accounting.portal'), backofficeController.accountantAccesses)
router.post('/accounting/accountant-access', requirePermission('accounting.portal'), backofficeController.createAccountantAccess)
router.put('/accounting/accountant-access/:id', requirePermission('accounting.portal'), backofficeController.updateAccountantAccess)
router.get('/fiscal/summary', requirePermission('accounting.view'), fiscalController.summary)
router.get('/fiscal/month-pending', requirePermission('accounting.view'), fiscalController.monthPending)
router.get('/fiscal/documents', requirePermission('accounting.view'), fiscalController.documents)
router.get('/fiscal/suggestion', requirePermission('finance.view'), fiscalController.suggestion)
router.get('/fiscal/proof-report', requirePermission('accounting.view'), fiscalController.proofReport)
router.get('/fiscal/alerts', requirePermission('accounting.view'), fiscalController.alerts)
router.get('/fiscal/sends', requirePermission('accounting.view'), fiscalController.sends)
router.get('/fiscal/rules', requirePermission('accounting.view'), fiscalController.getRules)
router.put('/fiscal/rules', requirePermission('accounting.edit'), fiscalController.saveRules)
router.post('/fiscal/sync', requirePermission('accounting.edit'), fiscalController.sync)
router.post('/fiscal/process', requirePermission('accounting.edit'), fiscalController.processAll)
router.put('/fiscal/documents/:id', requirePermission('accounting.edit'), fiscalController.update)
router.post('/fiscal/documents/:id/issue', requirePermission('accounting.edit'), fiscalController.issue)
router.post('/fiscal/documents/:id/send', requirePermission('accounting.edit'), fiscalController.send)
router.post('/fiscal/documents/:id/conclude', requirePermission('accounting.edit'), fiscalController.conclude)
router.get('/fiscal/receita-saude/professionals', requirePermission('accounting.view'), fiscalController.receitaSaudeProfessionals)
router.get('/fiscal/receita-saude/pending', requirePermission('accounting.view'), fiscalController.receitaSaudePending)
router.post('/fiscal/receita-saude/export', requirePermission('accounting.edit'), fiscalController.receitaSaudeExport)

// ======================
// FEEDBACKS
// ======================

router.get('/feedbacks', requirePermission('patients.view'), feedbackController.index)
router.get('/feedback/:id', requirePermission('patients.view'), feedbackController.show)
router.post('/feedbacks', requirePermission('patients.edit'), feedbackController.store)
router.put('/feedback/:id', requirePermission('patients.edit'), feedbackController.update)
router.delete('/feedback/:id', requirePermission('patients.edit'), feedbackController.remove)
router.post('/platform-feedbacks', platformFeedbackController.create)
router.get('/platform-feedbacks', platformFeedbackController.listMine)
router.get('/platform-feedbacks/all', requireWmundiStaff, platformFeedbackController.listAll)
router.put('/platform-feedbacks/:id/status', requireWmundiStaff, platformFeedbackController.updateStatus)

export default router