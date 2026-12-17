import app from '~/app'
import template from 'text!./record-loader-ng-v.html'
import recordLoader from './record-loader.vue'

app.directive('recordLoaderNgV', [function () {
  return {
    restrict: 'E',
    template,
    replace: true,
    scope: {
      linkTarget: '@',
      document: '=ngModel',
      locale: '=?',
      hide: '@',
      showDetails: '=',
      api: '=?',
      documentInfo: '=?'
    },
    link: function ($scope, $element, $attr) {
      $scope.$watchGroup(['document', 'documentInfo'], function () {
        $scope.mergedDocumentInfo = { ...$scope.documentInfo, body: $scope.document || $scope.documentInfo?.body }
      })

      $scope.vueComponent = {
        components: { recordLoader }
      }
    }
  }
}])
