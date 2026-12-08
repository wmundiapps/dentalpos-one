<?php
/* WMundi — acerto do fechamento da compra (WooCommerce). Colar no Code Snippets (executar em todo lugar) e ativar.
   1) Exige o aceite dos termos e do direito de arrependimento antes de pagar (check-in da compra).
   2) Depois de pago, leva o cliente à página de obrigado com os próximos passos (check-out).
   Os textos legais abaixo são minuta: só valem com aprovação do Robson e revisão da Dra. Roberta. */

add_action( 'woocommerce_review_order_before_submit', function () {
	woocommerce_form_field( 'wm_aceite', array(
		'type'     => 'checkbox',
		'required' => true,
		'label'    => 'Li e aceito os <a href="/termos-de-uso-e-privacidade/" target="_blank" rel="noopener">termos de uso e a política de privacidade</a> e a política de <a href="/reembolso_devolucoes/" target="_blank" rel="noopener">reembolso e devoluções</a>.',
	) );
	echo '<p style="font-size:.85em;color:#555">Compras feitas pela internet têm direito de arrependimento em até 7 dias (art. 49 do Código de Defesa do Consumidor). Veja as condições na política de reembolso.</p>';
} );

add_action( 'woocommerce_checkout_process', function () {
	if ( empty( $_POST['wm_aceite'] ) ) {
		wc_add_notice( 'Para continuar, aceite os termos e a política de reembolso.', 'error' );
	}
} );

add_action( 'woocommerce_checkout_update_order_meta', function ( $order_id ) {
	if ( ! empty( $_POST['wm_aceite'] ) ) {
		update_post_meta( $order_id, '_wm_aceite_em', current_time( 'mysql' ) );
		update_post_meta( $order_id, '_wm_aceite_ip', isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '' );
	}
} );

add_action( 'woocommerce_thankyou', function ( $order_id ) {
	$order = wc_get_order( $order_id );
	if ( ! $order || ! $order->has_status( array( 'processing', 'completed' ) ) ) {
		return;
	}
	echo '<script>setTimeout(function(){location.href="https://wmundi.com/obrigado/?pedido=' . esc_js( $order->get_order_number() ) . '"},4000)</script>';
} );
